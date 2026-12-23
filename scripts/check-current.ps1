<#
.SYNOPSIS
    Antigravity 汉化项目统一检查入口。

.DESCRIPTION
    仅针对当前源码运行必需检查，不依赖历史 work/adapt-* 目录。
    任一项必需检查失败即以非零退出码结束，供本地与 CI 复用。

    检查顺序：
      1. 依赖检查（Node.js、.NET 10 SDK、Chrome）
      2. 词库质量门禁
      3. 运行时语法检查
      4. 内核生成同步检查（重建汉化内核.js --check）
      5. 浏览器渲染回归（可用 -SkipBrowser 跳过）
      6. 打包一致性门禁（源码 <-> bundle <-> 已安装 ASAR）
      7. 版本一致性门禁（内核版本、词条数、运行时期望值互相对齐）

.PARAMETER SkipBrowser
    跳过需要 Chrome 的渲染回归，并把该项记为“未运行”。

.PARAMETER AsarPath
    用于打包一致性比较的 app.asar 路径。默认使用本机 Antigravity 安装路径；
    传空字符串可跳过安装层比较。

.PARAMETER PristineAsarPath
    用于锚点检查与安装演习的官方原版归档。默认自动探测；
    传空字符串可明确跳过依赖原版归档的用例。

.PARAMETER ReportPath
    结果 JSON 落盘路径，默认 work/check-current-result.json。
#>
[CmdletBinding()]
param(
    [switch]$SkipBrowser,
    [string]$AsarPath,
    [string]$PristineAsarPath,
    [string]$ReportPath
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $repoRoot
if (-not $ReportPath) { $ReportPath = Join-Path $repoRoot 'work\check-current-result.json' }
if (-not [IO.Path]::IsPathRooted($ReportPath)) { $ReportPath = Join-Path $repoRoot $ReportPath }
$ReportPath = [IO.Path]::GetFullPath($ReportPath)
New-Item -ItemType Directory -Path (Split-Path -Parent $ReportPath) -Force | Out-Null

$results = New-Object System.Collections.Generic.List[object]
function Add-Result([string]$Name, [string]$Status, [string]$Detail) {
    $results.Add([pscustomobject]@{ name = $Name; status = $Status; detail = $Detail })
    $color = switch ($Status) { 'PASS' { 'Green' } 'FAIL' { 'Red' } default { 'Yellow' } }
    Write-Host ("[{0}] {1} - {2}" -f $Status, $Name, $Detail) -ForegroundColor $color
}

# ---- 1. dependencies ----
$depsOk = $true
$nodeExe = $null
try { $nodeExe = (Get-Command node -ErrorAction Stop).Source } catch { }
if (-not $nodeExe) { Add-Result 'node' 'FAIL' '未找到 Node.js'; $depsOk = $false }
else { Add-Result 'node' 'PASS' (& $nodeExe --version) }

try {
    $sdkExe = & (Join-Path $PSScriptRoot 'lib/dotnet-sdk.ps1')
    Add-Result 'dotnet-sdk' 'PASS' "$(& $sdkExe --version) ($sdkExe)"
} catch {
    Add-Result 'dotnet-sdk' 'FAIL' $_.Exception.Message
    $depsOk = $false
}

$chromeExe = if ($env:ZH_CHROME_PATH) { $env:ZH_CHROME_PATH } else {
    Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
}
$chromeOk = Test-Path -LiteralPath $chromeExe
if ($SkipBrowser) { Add-Result 'chrome' 'SKIP' '调用方要求跳过浏览器回归' }
elseif ($chromeOk) { Add-Result 'chrome' 'PASS' $chromeExe }
else { Add-Result 'chrome' 'FAIL' "未找到 Chrome：$chromeExe（可设置 ZH_CHROME_PATH）" }

if (-not $SkipBrowser -and -not (Test-Path -LiteralPath 'node_modules/playwright/package.json')) {
    Add-Result 'browser-dependencies' 'FAIL' '未安装 Playwright，请先运行 npm ci。'
    $chromeOk = $false
}

function Save-Result {
    $failed = @($results | Where-Object { $_.status -eq 'FAIL' }).Count
    $skipped = @($results | Where-Object { $_.status -eq 'SKIP' }).Count
    [pscustomobject]@{
        generatedAt = (Get-Date).ToString('s')
        repoRoot    = $repoRoot
        failed      = $failed
        skipped     = $skipped
        results     = $results
    } | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $ReportPath -Encoding UTF8
    Write-Host ("检查完成：失败 {0} 项，跳过/未运行 {1} 项。结果：{2}" -f $failed, $skipped, $ReportPath)
    if ($failed -gt 0) { exit 1 }
    exit 0
}

if (-not $depsOk) { Save-Result }

function Invoke-Check([string]$Name, [string[]]$CommandArgs, [bool]$Required, [int]$SkipExitCode = -1, [int]$Retries = 0) {
    Write-Host ("--- {0}" -f $Name) -ForegroundColor Cyan
    $attempt = 0
    while ($true) {
        $attempt++
        & $nodeExe @CommandArgs 2>&1 | ForEach-Object { Write-Host $_ }
        $code = $LASTEXITCODE
        if ($code -eq 0) { Add-Result $Name 'PASS' 'exit 0'; return $code }
        if ($code -eq $SkipExitCode) { Add-Result $Name 'SKIP' '未提供官方原版 ASAR'; return $code }
        if ($attempt -le $Retries) {
            Write-Host ("    [{0}] 失败 exit {1}，自动重试 {2}/{3} ..." -f $Name, $code, $attempt, $Retries) -ForegroundColor Yellow
            Start-Sleep -Seconds 1
            continue
        }
        if ($Required) { Add-Result $Name 'FAIL' "exit $code" } else { Add-Result $Name 'SKIP' "exit $code（非必需）" }
        return $code
    }
}

# ---- 2..4, 6: source-level gates ----
$null = Invoke-Check 'dictionary-quality' @('tests/localization/dictionary-quality.cjs') $true
$null = Invoke-Check 'skill-detail-quality' @('tests/localization/skill-detail-quality.cjs') $true
$null = Invoke-Check 'runtime-syntax' @('--check', 'src/AntigravityZhManager/Assets/translate.js') $true
$null = Invoke-Check 'regex-safety' @('tests/localization/regex-safety.cjs') $true
$null = Invoke-Check 'deep-interface-coverage' @('tests/localization/deep-interface-coverage.cjs') $true
$null = Invoke-Check 'kernel-sync' @('维护工具/重建汉化内核.js', '--check') $true
$null = Invoke-Check 'generator-consistency' @('tests/packaging/generator-consistency.cjs') $true

if (-not $SkipBrowser -and $chromeOk) {
    $old = $env:ZH_CHROME_PATH
    try {
        $env:ZH_CHROME_PATH = $chromeExe
        $null = Invoke-Check 'renderer-regression' @('tests/renderer/status-label-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'scheduler-responsiveness' @('tests/renderer/scheduler-responsiveness.cjs') $true -Retries 1
        $null = Invoke-Check 'wrapper-guard' @('tests/renderer/wrapper-guard.cjs') $true -Retries 1
        $null = Invoke-Check 'notification-hook' @('tests/renderer/notification-hook.cjs') $true -Retries 1
        $null = Invoke-Check 'missing-ui-regression' @('tests/renderer/missing-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'delete-dialog-regression' @('tests/renderer/delete-dialog-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v225-ui-regression' @('tests/renderer/v225-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v227-ui-regression' @('tests/renderer/v227-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v228-ui-regression' @('tests/renderer/v228-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v232-ui-regression' @('tests/renderer/v232-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v68-localization-regression' @('tests/renderer/v68-localization-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'builtin-skills-regression' @('tests/renderer/builtin-skills-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'plugin-readme-regression' @('tests/renderer/plugin-readme-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'global-localization-regression' @('tests/renderer/global-localization-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'skill-details-regression' @('tests/renderer/skill-detail-views-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'skill-detail-lazy-regression' @('tests/renderer/skill-detail-lazy-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'skill-detail-react-regression' @('tests/renderer/skill-detail-react-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'azure-theme-regression' @('tests/renderer/azure-theme-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'schedule-summary-regression' @('tests/renderer/schedule-summary-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'marketplace-cards-regression' @('tests/renderer/marketplace-cards-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'marketplace-detail-regression' @('tests/renderer/marketplace-detail-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v235-ui-regression' @('tests/renderer/v235-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v236-ui-regression' @('tests/renderer/v236-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v237-ui-regression' @('tests/renderer/v237-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v238-ui-regression' @('tests/renderer/v238-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v239-ui-regression' @('tests/renderer/v239-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v241-ui-regression' @('tests/renderer/v241-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v242-ui-regression' @('tests/renderer/v242-ui-regression.cjs') $true -Retries 1
        $null = Invoke-Check 'v243-ui-regression' @('tests/renderer/v243-ui-regression.cjs') $true -Retries 1
    } finally { $env:ZH_CHROME_PATH = $old }
} else {
    Add-Result 'renderer-regression' 'SKIP' '未运行浏览器回归（依赖不可用或显式跳过）'
}

$asarOptions = @()
if ($AsarPath) { $asarOptions = @('--asar', $AsarPath) }
elseif ($PSBoundParameters.ContainsKey('AsarPath')) { $asarOptions = @('--no-asar') }
elseif ($env:ZH_ASAR) { $asarOptions = @('--asar', $env:ZH_ASAR) }
$null = Invoke-Check 'bundle-consistency' (@('tests/packaging/bundle-consistency.cjs') + $asarOptions) $true
$null = Invoke-Check 'native-ui' @('tests/renderer/native-ui.cjs') $true -Retries 1
$null = Invoke-Check 'native-context-menu' @('tests/renderer/native-context-menu.cjs') $true -Retries 1
$null = Invoke-Check 'version-consistency' @('tests/packaging/version-consistency.cjs') $true
$null = Invoke-Check 'release-consistency' @('tests/packaging/release-consistency.cjs') $true
$baselineArgs = @('tests/packaging/baseline-manifest.cjs') + $asarOptions
if ($PristineAsarPath) { $baselineArgs += @('--pristine', $PristineAsarPath) }
elseif ($PSBoundParameters.ContainsKey('PristineAsarPath')) { $baselineArgs += '--no-pristine' }
$null = Invoke-Check 'baseline-manifest' $baselineArgs $true

$anchorArgs = @('tests/packaging/anchor-coverage.cjs')
$sourceOnly = $PSBoundParameters.ContainsKey('PristineAsarPath') -and -not $PristineAsarPath
if ($sourceOnly) { $anchorArgs += '--no-asar' }
elseif ($PristineAsarPath) { $anchorArgs += @('--asar', $PristineAsarPath) }
$null = Invoke-Check 'anchor-coverage' $anchorArgs $true -SkipExitCode 3

# Run the same test project with the SDK already detected above. Invoking a
# second .ps1 can be blocked by Windows file-signing policy even when this
# entry point is allowed; executing dotnet does not change that policy.
$engineArgs = @('run', '--project', 'tests/packaging/engine-tests/EngineTests.csproj', '-c', 'Release')
if ($sourceOnly) { $engineArgs += @('--', '--source-only') }
$oldPristine = $env:ZH_PRISTINE_ASAR
try {
    if ($PristineAsarPath) { $env:ZH_PRISTINE_ASAR = $PristineAsarPath }
    & $sdkExe @engineArgs 2>&1 | ForEach-Object {
        Write-Host $_
        if ("$_" -match '^\[SKIP\] (engine-[a-z-]+) (.+)$') { Add-Result $Matches[1] 'SKIP' $Matches[2] }
    }
    if ($LASTEXITCODE -eq 0) { Add-Result 'engine-baseline' 'PASS' 'exit 0' }
    else { Add-Result 'engine-baseline' 'FAIL' "exit $LASTEXITCODE" }
} finally {
    $env:ZH_PRISTINE_ASAR = $oldPristine
}
Save-Result
