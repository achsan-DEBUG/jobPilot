#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)][string]$MiktexDir,
    [Parameter(Position = 1)][string]$RuntimeDir,
    [Parameter(Position = 2)][string]$MasterTex,
    [switch]$Replace
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Get-Directory([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force
    if (-not $item.PSIsContainer) { throw "Not a directory: $Path" }
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        $item = $item.ResolveLinkTarget($true)
        if (-not $item -or -not (Test-Path -LiteralPath $item.FullName -PathType Container)) {
            throw "Invalid directory link: $Path"
        }
    }
    return $item.FullName
}

function Test-Within([string]$Path, [string]$Parent) {
    return $Path.Equals($Parent, [StringComparison]::OrdinalIgnoreCase) -or
        $Path.StartsWith($Parent.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)
}

function Assert-NoLinks([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Unexpected link or junction: $Path"
    }
    if ($item.PSIsContainer) {
        Get-ChildItem -LiteralPath $Path -Recurse -Force | ForEach-Object {
            if ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "Unexpected link or junction: $($_.FullName)"
            }
        }
    }
}

function Copy-Tree([string]$Source, [string]$Destination, [string[]]$ExcludedDirectories) {
    $arguments = @($Source, $Destination, "/E", "/COPY:DAT", "/DCOPY:DAT", "/XJ", "/R:1",
        "/W:1", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/XF", "*.log", "*.lock")
    if ($ExcludedDirectories.Count -gt 0) { $arguments += @("/XD") + $ExcludedDirectories }
    & robocopy.exe @arguments
    if ($LASTEXITCODE -ge 8) { throw "Copy failed with robocopy exit code $LASTEXITCODE." }
}

function Invoke-Preflight([string]$Root) {
    $env:CV_RENDERER_ROOT = $Root
    Push-Location $project
    try {
        & $npm run cv:preflight -- $MasterTex
        if ($LASTEXITCODE -ne 0) { throw "Isolated PDF preflight failed." }
    } finally {
        Pop-Location
    }
}

function Initialize-PrivateTex([string]$Root) {
    $bin = Join-Path $Root "miktex\texmfs\install\miktex\bin\x64"
    $tex = Join-Path $bin "pdflatex.exe"
    $miktexExe = Join-Path $bin "miktex.exe"
    if (-not (Test-Path -LiteralPath $miktexExe -PathType Leaf)) {
        throw "Missing MiKTeX maintenance executable: $miktexExe"
    }
    $jobs = Join-Path $project "data\cv-renderer\jobs"
    $workspace = Join-Path $jobs "bootstrap-$([guid]::NewGuid().ToString('N'))"
    New-Item -ItemType Directory -Path $workspace -Force | Out-Null
    $names = @("TEMP", "TMP", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "HOME", "PATH")
    $saved = @{}
    foreach ($name in $names) {
        $saved[$name] = [Environment]::GetEnvironmentVariable($name, "Process")
        [Environment]::SetEnvironmentVariable($name, $workspace, "Process")
    }
    $env:PATH = "$bin;$(Join-Path $env:SystemRoot 'System32')"
    try {
        [IO.File]::WriteAllText(
            (Join-Path $workspace "main.tex"),
            '\documentclass{article}\begin{document}Test\end{document}',
            [Text.Encoding]::ASCII
        )
        Push-Location $workspace
        try {
            & $miktexExe --disable-installer fndb refresh *> $null
            if ($LASTEXITCODE -ne 0) { throw "Private MiKTeX filename database refresh failed." }
            & $tex --disable-installer --disable-write18 --dont-parse-first-line `
                --interaction=nonstopmode --halt-on-error main.tex *> $null
            if ($LASTEXITCODE -ne 0) { throw "Private pdfLaTeX format initialization failed." }
        } finally {
            Pop-Location
        }
    } finally {
        foreach ($name in $names) {
            [Environment]::SetEnvironmentVariable($name, $saved[$name], "Process")
        }
        Remove-Item -LiteralPath $workspace -Recurse -Force
    }
}

if (-not $IsWindows) { throw "The CV AppContainer sandbox requires Windows." }
$project = Split-Path -Parent $PSScriptRoot
$miktex = Get-Directory $MiktexDir
$texmfs = if (Test-Path -LiteralPath (Join-Path $miktex "texmfs") -PathType Container) {
    Join-Path $miktex "texmfs"
} else {
    $miktex
}
$texmfsItem = Get-Item -LiteralPath $texmfs -Force
if ($texmfsItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw "Unexpected link or junction: $texmfs"
}
$install = Join-Path $texmfs "install"
$data = Join-Path $texmfs "data"
$configPath = Join-Path $texmfs "config"
$config = if (Test-Path -LiteralPath $configPath -PathType Container) {
    Get-Directory $configPath
} else {
    $null
}
$tex = Join-Path $install "miktex\bin\x64\pdflatex.exe"
if (-not (Test-Path -LiteralPath $tex -PathType Leaf)) {
    throw "Missing pdfLaTeX: $tex"
}
if ($Replace -and -not $MasterTex) { throw "Replacing a runtime requires MasterTex for preflight." }
if ($MasterTex) {
    $MasterTex = (Get-Item -LiteralPath $MasterTex).FullName
    if (-not (Test-Path -LiteralPath $MasterTex -PathType Leaf)) {
        throw "MasterTex must be a file."
    }
    $npm = (Get-Command npm.cmd -ErrorAction Stop).Source
}
if (-not $RuntimeDir) {
    $RuntimeDir = if ($env:CV_RENDERER_ROOT) {
        $env:CV_RENDERER_ROOT
    } else {
        Join-Path $project "data\cv-renderer\runtime"
    }
}
$runtime = [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetFullPath($RuntimeDir))
if ($runtime.Contains('"') -or $runtime -eq [IO.Path]::GetPathRoot($runtime) -or
    (Test-Within $project $runtime)) {
    throw "RuntimeDir must be a private directory, not a filesystem root or project ancestor."
}
foreach ($source in @($miktex, $config)) {
    if ($source -and ((Test-Within $runtime $source) -or (Test-Within $source $runtime))) {
        throw "RuntimeDir must not overlap an installation source."
    }
}
$ancestor = $runtime
while ($ancestor) {
    if (Test-Path -LiteralPath $ancestor) {
        $item = Get-Item -LiteralPath $ancestor -Force
        if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "RuntimeDir must not traverse a file, link or junction: $ancestor"
        }
    }
    $ancestor = Split-Path -Parent $ancestor
}
if ((Test-Path -LiteralPath $runtime) -and -not $Replace) {
    throw "RuntimeDir already exists. Nothing was changed; choose another directory or use -Replace."
}
foreach ($tree in @($install, $data)) {
    if (Test-Path -LiteralPath $tree) { Assert-NoLinks $tree }
}
$configInputs = if ($config) { Join-Path $config "tex\generic\config" } else { $null }
if ($configInputs -and (Test-Path -LiteralPath $configInputs)) {
    foreach ($part in @("tex", "tex\generic", "tex\generic\config")) {
        $item = Get-Item -LiteralPath (Join-Path $config $part) -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Unexpected link or junction: $($item.FullName)"
        }
    }
    Assert-NoLinks $configInputs
}

$stage = "$runtime.staging-$([guid]::NewGuid().ToString('N'))"
$backup = "$runtime.backup-$([guid]::NewGuid().ToString('N'))"
$savedRoot = $env:CV_RENDERER_ROOT
$movedOriginal = $false
$installed = $false
$completed = $false
try {
    $destination = Join-Path $stage "miktex\texmfs"
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    Copy-Tree $install (Join-Path $destination "install") @()
    if (Test-Path -LiteralPath $data -PathType Container) {
        Copy-Tree $data (Join-Path $destination "data") @(
            (Join-Path $data "miktex\log"),
            (Join-Path $data "miktex\cache")
        )
    }
    if ($configInputs -and (Test-Path -LiteralPath $configInputs -PathType Container)) {
        $targetConfig = Join-Path $destination "config\tex\generic\config"
        New-Item -ItemType Directory -Path $targetConfig -Force | Out-Null
        foreach ($name in @("language.dat", "language.dat.lua", "language.def", "pdftexconfig.tex")) {
            $file = Join-Path $configInputs $name
            if (Test-Path -LiteralPath $file -PathType Leaf) {
                Copy-Item -LiteralPath $file -Destination $targetConfig
            }
        }
    }
    Initialize-PrivateTex $stage
    if ($MasterTex) { Invoke-Preflight $stage }
    if (Test-Path -LiteralPath $runtime) {
        Move-Item -LiteralPath $runtime -Destination $backup
        $movedOriginal = $true
    }
    Move-Item -LiteralPath $stage -Destination $runtime
    $installed = $true
    Initialize-PrivateTex $runtime
    if ($MasterTex) { Invoke-Preflight $runtime }
    $completed = $true
    if ($movedOriginal) {
        Remove-Item -LiteralPath $backup -Recurse -Force
        $movedOriginal = $false
    }
    if ($MasterTex) {
        Write-Host "Private runtime initialized and isolated preflight passed: $runtime"
    } else {
        Write-Host "Private runtime copied. Run cv:preflight before starting JobPilot."
    }
} catch {
    if (-not $completed) {
        if ($installed) {
            Move-Item -LiteralPath $runtime -Destination $stage
            $installed = $false
        }
        if ($movedOriginal) {
            Move-Item -LiteralPath $backup -Destination $runtime
            $movedOriginal = $false
        }
    }
    throw
} finally {
    $env:CV_RENDERER_ROOT = $savedRoot
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
