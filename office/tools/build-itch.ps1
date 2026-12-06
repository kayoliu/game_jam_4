# 打包 itch.io 用的 HTML5 版本（單人）
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File office\tools\build-itch.ps1
# 產出：dist\itch\（解開的檔案，可以本機測）和 dist\too-much-itch.zip（上傳 itch.io 用）
# - 只複製 3D 版需要的東西：3d.html、src、vendor、assets、ui-*.css、manifest
# - index.html = 3d.html（itch 要求入口叫 index.html；office 原本的 index.html 是舊 2D 版，不帶）
# - html 裡加 window.TOO_MUCH_RELEASE = true：藏掉多人 / 甩鍋練習（itch 沒有伺服器）、關掉 F1 調參面板和 F3 / F4 測試鍵

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)   # 專案根目錄
$office = Join-Path $root 'office'
$distRoot = Join-Path $root 'dist'
$out = Join-Path $distRoot 'itch'
$zip = Join-Path $distRoot 'too-much-itch.zip'

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force $out | Out-Null

foreach ($dir in 'src', 'vendor', 'assets') {
  Copy-Item (Join-Path $office $dir) (Join-Path $out $dir) -Recurse
}
Get-ChildItem $office -Filter 'ui-*.css' | Copy-Item -Destination $out
Copy-Item (Join-Path $office 'manifest.webmanifest') $out

# 3d.html → 加上 release 旗標，存成 3d.html（職位試玩連結用）和 index.html（itch 入口）
$utf8 = New-Object System.Text.UTF8Encoding $false
$html = [IO.File]::ReadAllText((Join-Path $office '3d.html'), $utf8)
$flag = '<script>window.TOO_MUCH_RELEASE = true;</script>'
if ($html -notmatch '<head>') { throw '3d.html 找不到 <head>' }
$html = $html -replace '<head>', "<head>`n  $flag"
[IO.File]::WriteAllText((Join-Path $out '3d.html'), $html, $utf8)
[IO.File]::WriteAllText((Join-Path $out 'index.html'), $html, $utf8)

# 壓縮（index.html 在 zip 最上層）。不用 Compress-Archive：Windows PowerShell 5.1 會寫成反斜線路徑，
# itch.io 在 Linux 解壓會變成「assets\xxx.png」這種檔名，整個讀不到
if (Test-Path $zip) { Remove-Item $zip -Force }
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  $base = (Resolve-Path $out).Path.TrimEnd('\') + '\'
  foreach ($file in Get-ChildItem $out -Recurse -File) {
    $name = $file.FullName.Substring($base.Length).Replace('\', '/')
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $name, 'Optimal')
  }
} finally { $archive.Dispose() }

$files = (Get-ChildItem $out -Recurse -File).Count
$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "完成：$zip（$mb MB，$files 個檔案）"
