<#
.SYNOPSIS
    运行引擎侧基线判定回归（编译生产 BaselineManifest.cs）。
#>
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location -LiteralPath $repoRoot
$dotnet = & (Join-Path $repoRoot 'scripts/lib/dotnet-sdk.ps1')
& $dotnet run --project 'tests/packaging/engine-tests/EngineTests.csproj' -c Release --nologo
exit $LASTEXITCODE
