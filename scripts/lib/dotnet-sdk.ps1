$pathCommand = Get-Command dotnet -CommandType Application -ErrorAction SilentlyContinue
$candidates = @(
    $env:ZH_DOTNET_PATH
    $pathCommand.Source
    (Join-Path $env:USERPROFILE '.dotnet\dotnet.exe')
    (Join-Path $env:LOCALAPPDATA 'dotnet\dotnet.exe')
    (Join-Path $env:ProgramFiles 'dotnet\dotnet.exe')
)

foreach ($candidate in $candidates | Where-Object { $_ } | Select-Object -Unique) {
    if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
    $version = & $candidate --version 2>$null
    if ($LASTEXITCODE -eq 0 -and $version -match '^10\.0\.\d+$') {
        return $candidate
    }
}
throw '未找到 .NET 10 SDK，请安装 SDK 或设置 ZH_DOTNET_PATH 指向 dotnet.exe。'
