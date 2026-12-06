# 打包 itch.io 用的 HTML5 版本（單人）
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File office\tools\build-itch.ps1
# 產出：dist\itch\（解開的檔案，可以本機測）和 dist\too-much-itch.zip（上傳 itch.io 用）
# - 只帶 3D 版需要的檔案（排除清單在 release-common.ps1）
# - index.html = 3d.html（itch 要求入口叫 index.html；office 原本的 index.html 是舊 2D 版，不帶）
# - TOO_MUCH_SOLO：藏掉多人 / 甩鍋練習（itch 沒有伺服器）
# - TOO_MUCH_RELEASE：關掉 F1 調參面板和 F3 / F4 測試鍵

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'release-common.ps1')
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)   # 專案根目錄
$office = Join-Path $root 'office'
$distRoot = Join-Path $root 'dist'
$out = Join-Path $distRoot 'itch'
$zip = Join-Path $distRoot 'too-much-itch.zip'

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Copy-Game3D $office $out @('TOO_MUCH_RELEASE', 'TOO_MUCH_SOLO')
Assert-CleanRelease $out
New-ReleaseZip $out $zip   # index.html 在 zip 最上層

$files = (Get-ChildItem $out -Recurse -File).Count
$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "完成：$zip（$mb MB，$files 個檔案）"
