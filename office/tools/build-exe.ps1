# 打包 Windows 版（Electron 外殼，單人 + 多人；解壓後雙擊 TooMuch.exe 就能玩，不用裝任何東西）
# - exe 啟動時自己開多人房間伺服器（Electron 內建 Node），同網路的朋友用瀏覽器加入；第一次開會跳防火牆，允許私人網路即可
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File office\tools\build-exe.ps1
# 產出：dist\TooMuch-windows\ 和 dist\too-much-windows.zip（發給玩家 / 上傳 itch 的 Windows 版）
# - 先跑 build-html.ps1，HTML 版（含 server\）就是 resources\app\game\ 的內容
# - Electron 官方 zip 下載一次後放在 dist\.cache\（會核對官方 SHA256）
# - electron.exe 只改檔名不改內容（自己用 csc 編的啟動器會被 Windows Defender 當病毒刪掉，Electron 官方檔不會）
# - exe 沒有數位簽章，玩家第一次開會看到 SmartScreen：按「其他資訊 → 仍要執行」

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$ElectronVersion = '45.6.1'

$tools = $PSScriptRoot
$root = Split-Path -Parent (Split-Path -Parent $tools)
$distRoot = Join-Path $root 'dist'
$cache = Join-Path $distRoot '.cache'
$out = Join-Path $distRoot 'TooMuch-windows'
$zip = Join-Path $distRoot 'too-much-windows.zip'
$app = Join-Path $out 'resources\app'

& (Join-Path $tools 'build-html.ps1')

# Electron 官方 zip（有快取就不重抓）
New-Item -ItemType Directory -Force $cache | Out-Null
$ezName = "electron-v$ElectronVersion-win32-x64.zip"
$ez = Join-Path $cache $ezName
$sums = Join-Path $cache "SHASUMS256-v$ElectronVersion.txt"
$base = "https://github.com/electron/electron/releases/download/v$ElectronVersion"
if (-not (Test-Path $sums)) { Invoke-WebRequest "$base/SHASUMS256.txt" -OutFile $sums -UseBasicParsing }
if (-not (Test-Path $ez)) { Write-Host "下載 $ezName ..."; Invoke-WebRequest "$base/$ezName" -OutFile $ez -UseBasicParsing }
$want = ((Select-String $sums -Pattern ([regex]::Escape($ezName) + '$')).Line -split '\s+')[0]
$got = (Get-FileHash $ez -Algorithm SHA256).Hash.ToLower()
if ($want -ne $got) { Remove-Item $ez -Force; throw "$ezName 的 SHA256 不符，已刪除，請重跑" }

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($ez, $out)
Rename-Item (Join-Path $out 'electron.exe') 'TooMuch.exe'
Remove-Item (Join-Path $out 'resources\default_app.asar') -ErrorAction SilentlyContinue
Remove-Item (Join-Path $out 'LICENSES.chromium.html') -ErrorAction SilentlyContinue   # 很大；LICENSE 保留

New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $tools 'electron\main.js'), (Join-Path $tools 'electron\package.json') $app
Copy-Item (Join-Path $distRoot 'html') (Join-Path $app 'game') -Recurse
Remove-Item (Join-Path $app 'game\start-server.bat'), (Join-Path $app 'game\說明.txt')   # exe 自己開伺服器，用不到

# 視窗圖示：黃色圓角方塊 + 「社」字
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap 256, 256
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.Clear([System.Drawing.Color]::Transparent)
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 56; $x = 8; $y = 8; $w = 240; $h = 240
$path.AddArc($x, $y, $r, $r, 180, 90); $path.AddArc($x + $w - $r, $y, $r, $r, 270, 90)
$path.AddArc($x + $w - $r, $y + $h - $r, $r, $r, 0, 90); $path.AddArc($x, $y + $h - $r, $r, $r, 90, 90)
$path.CloseFigure()
$dark = [System.Drawing.Color]::FromArgb(255, 11, 12, 18)
$g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 214, 51))), $path)
$g.DrawPath((New-Object System.Drawing.Pen $dark, 14), $path)
$font = New-Object System.Drawing.Font 'Microsoft JhengHei', 150, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$fmt = New-Object System.Drawing.StringFormat
$fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
$g.DrawString([string][char]0x793E, $font, (New-Object System.Drawing.SolidBrush $dark), (New-Object System.Drawing.RectangleF 0, 12, 256, 256), $fmt)
$g.Dispose()
$bmp.Save((Join-Path $app 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

# 壓縮：zip 最上層是 TooMuch-windows\ 資料夾，玩家解壓後不會散一地
if (Test-Path $zip) { Remove-Item $zip -Force }
$archive = [IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  $prefix = (Resolve-Path $distRoot).Path.TrimEnd('\') + '\'
  foreach ($file in Get-ChildItem $out -Recurse -File) {
    $name = $file.FullName.Substring($prefix.Length).Replace('\', '/')
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $name, 'Optimal')
  }
} finally { $archive.Dispose() }

$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "完成：$zip（$mb MB）"
