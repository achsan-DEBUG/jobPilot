param([Parameter(Mandatory = $true)][string]$RequestPath)
$ErrorActionPreference = "Stop"
$deadline = [DateTime]::UtcNow.AddSeconds(10)
while (-not (Test-Path -LiteralPath $RequestPath)) {
    if ([DateTime]::UtcNow -ge $deadline) { exit 126 }
    Start-Sleep -Milliseconds 100
}
$request = Get-Content -LiteralPath $RequestPath -Raw | ConvertFrom-Json
Add-Type -Path "$PSScriptRoot\cv-sandbox.cs"
$code = [CvSandbox]::Run(
    $request.runtime, $request.workspace, $request.executable,
    [string[]]$request.arguments, [string[]]$request.environment, $request.timeout
)
exit $code
