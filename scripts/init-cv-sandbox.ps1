#Requires -Version 7.0
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)][string]$MiktexDir,
    [Parameter(Mandatory = $true, Position = 1)][string]$PerlDir,
    [Parameter(Position = 2)][string]$RuntimeDir,
    [Parameter(Position = 3)][string]$MasterTex
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Get-InstallDirectory([string]$Path) {
    $item = Get-Item -LiteralPath $Path
    if (-not $item.PSIsContainer) { throw "Installation path is not a directory: $Path" }
    return $item.FullName
}

function Test-Within([string]$Path, [string]$Parent) {
    return $Path.Equals($Parent, [StringComparison]::OrdinalIgnoreCase) -or
        $Path.StartsWith($Parent.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)
}

function Assert-NoLinks([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Links and junctions are not supported: $Path"
    }
    if ($item.PSIsContainer) {
        Get-ChildItem -LiteralPath $Path -Recurse -Force | ForEach-Object {
            if ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw "Links and junctions are not supported: $($_.FullName)"
            }
        }
    }
}

function Invoke-Checked([string]$Executable, [string[]]$Arguments) {
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Executable failed with exit code $LASTEXITCODE."
    }
}

if (-not $IsWindows) { throw "The CV AppContainer sandbox requires Windows." }
$project = Split-Path -Parent $PSScriptRoot
$miktex = Get-InstallDirectory $MiktexDir
$perl = Get-InstallDirectory $PerlDir
$texmfs = if (Test-Path -LiteralPath (Join-Path $miktex "texmfs") -PathType Container) {
    Join-Path $miktex "texmfs"
} else {
    $miktex
}
$required = @(
    (Join-Path $texmfs "install\miktex\bin\x64\pdflatex.exe"),
    (Join-Path $texmfs "install\scripts\latexmk\latexmk.pl"),
    (Join-Path $perl "perl\bin\perl.exe")
)
foreach ($file in $required) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "Missing $file. Use portable MiKTeX with latexmk installed and the Strawberry Perl root."
    }
}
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
foreach ($source in @($miktex, $perl)) {
    if ((Test-Within $runtime $source) -or (Test-Within $source $runtime)) {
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
if ((Test-Path -LiteralPath $runtime) -and
    @(Get-ChildItem -LiteralPath $runtime -Force).Count -ne 0) {
    throw "RuntimeDir is not empty. Nothing was changed; choose a new private directory."
}
Assert-NoLinks $texmfs
Assert-NoLinks $perl

New-Item -ItemType Directory -Path (Join-Path $runtime "miktex") -Force | Out-Null
Copy-Item -LiteralPath $texmfs -Destination (Join-Path $runtime "miktex\texmfs") -Recurse -Force
Copy-Item -LiteralPath $perl -Destination (Join-Path $runtime "perl") -Recurse -Force

$savedPath = $env:PATH
$savedPerl5Lib = $env:PERL5LIB
$savedRoot = $env:CV_RENDERER_ROOT
try {
    $texExe = Join-Path $runtime "miktex\texmfs\install\miktex\bin\x64\pdflatex.exe"
    $perlExe = Join-Path $runtime "perl\perl\bin\perl.exe"
    $env:PATH = "$(Split-Path -Parent $texExe);$(Split-Path -Parent $perlExe);$savedPath"
    $env:PERL5LIB = Join-Path $runtime "perl\perl\lib"
    $env:CV_RENDERER_ROOT = $runtime
    Invoke-Checked $perlExe @("--version")
    Invoke-Checked $texExe @("--disable-installer", "--version")
    Invoke-Checked $perlExe @(
        (Join-Path $runtime "miktex\texmfs\install\scripts\latexmk\latexmk.pl"), "-norc", "-v"
    )
    if ($MasterTex) {
        Push-Location $project
        try {
            Invoke-Checked $npm @("run", "cv:preflight", "--", $MasterTex)
        } finally {
            Pop-Location
        }
        Write-Host "Sandbox initialized and preflight passed: $runtime"
    } else {
        Write-Host "Private runtime copied and tools checked: $runtime"
        Write-Host "PDF rendering is NOT enabled yet. Set CV_RENDERER_ROOT to this path and run:"
        Write-Host 'npm run cv:preflight -- ''C:\private\master.tex'''
    }
    Write-Host "For a custom runtime, persist CV_RENDERER_ROOT in .env.local. Restart JobPilot."
} finally {
    $env:PATH = $savedPath
    $env:PERL5LIB = $savedPerl5Lib
    $env:CV_RENDERER_ROOT = $savedRoot
}
