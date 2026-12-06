# 打包多人連線版（網頁 + 房間伺服器）
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File office\tools\build-multiplayer.ps1
# 產出：dist\too-much-multiplayer.zip
# - 多人要靠 server\server.mjs（同時提供網頁和 /ws 連線），itch.io 這種靜態網頁空間跑不動，
#   所以這包是給「一台電腦開伺服器、同網路的人用瀏覽器連」或部署到支援 Node 的主機
# - 內容：server\（server.mjs、bot.mjs）+ office\（只帶 3D 版，排除清單在 release-common.ps1）+ start-server.bat + 說明
# - 保留多人和甩鍋練習，只關掉調參面板和 F3 / F4（TOO_MUCH_RELEASE）

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'release-common.ps1')
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$office = Join-Path $root 'office'
$distRoot = Join-Path $root 'dist'
$out = Join-Path $distRoot 'multiplayer'
$zip = Join-Path $distRoot 'too-much-multiplayer.zip'

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Copy-Game3D $office (Join-Path $out 'office') @('TOO_MUCH_RELEASE')
New-Item -ItemType Directory -Force (Join-Path $out 'server') | Out-Null
Copy-Item (Join-Path $root 'server\server.mjs'), (Join-Path $root 'server\bot.mjs') (Join-Path $out 'server')   # smoke.mjs 是開發用測試，不帶

$ascii = New-Object System.Text.ASCIIEncoding
[IO.File]::WriteAllText((Join-Path $out 'start-server.bat'), @"
@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js not found. Install it from https://nodejs.org/ then run this again. & pause & exit /b 1)
start "" http://localhost:5180/
node server\server.mjs
pause
"@.Replace("`n", "`r`n"), $ascii)

$utf8bom = New-Object System.Text.UTF8Encoding $true
[IO.File]::WriteAllText((Join-Path $out '說明.txt'), @"
TOO MUCH 社畜的一天 — 多人連線版

【需要】
開伺服器的那台電腦要裝 Node.js 18 以上（https://nodejs.org/）。
其他玩家只要瀏覽器，不用裝任何東西。

【開始】
1. 雙擊 start-server.bat（Windows 防火牆跳出來時，請允許「私人網路」）
2. 黑色視窗會列出網址，例如：
     同網路的手機 / 電腦：http://192.168.1.23:5180/3d.html?room=1
3. 自己的瀏覽器會自動打開；朋友在同一個 Wi-Fi / 網路下開上面那個網址
4. 主選單選「多人模式」→ 輸入房間名稱 → 大家進同一個房間，房主按開始
   最多 4 人，可以加 AI 同事

黑色視窗關掉 = 伺服器關閉，所有人斷線。

【放到網路上給遠端的人玩】
把整個資料夾部署到支援 Node.js 的主機（Render、Railway、Fly.io、自己的 VPS…），
啟動指令：node server/server.mjs
主機給的埠號用環境變數 PORT 傳入（例如 PORT=8080 node server/server.mjs）。
"@.Replace("`n", "`r`n"), $utf8bom)

Assert-CleanRelease (Join-Path $out 'office')
New-ReleaseZip $out $zip 'TooMuch-multiplayer'

$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "完成：$zip（$mb MB）"
