# 打包 HTML 版（單人 + 多人同一包）
# 用法（在專案根目錄）：powershell -ExecutionPolicy Bypass -File office\tools\build-html.ps1
# 產出：dist\html\（解開的檔案）和 dist\too-much-html.zip
# 同一個 zip 兩種用法：
#   - 直接上傳 itch.io（index.html 在最上層）：靜態網頁沒有伺服器，主選單自動只顯示單人模式
#   - 解壓後跑 start-server.bat（或 node server/server.mjs）：多人模式和甩鍋練習自動出現，同網路的人用瀏覽器連
# - 只帶 3D 版需要的檔案（排除清單在 release-common.ps1）
# - TOO_MUCH_RELEASE：關掉 F1 調參面板和 F3 / F4 測試鍵

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'release-common.ps1')
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)   # 專案根目錄
$office = Join-Path $root 'office'
$distRoot = Join-Path $root 'dist'
$out = Join-Path $distRoot 'html'
$zip = Join-Path $distRoot 'too-much-html.zip'

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
Copy-Game3D $office $out @('TOO_MUCH_RELEASE')
Assert-CleanRelease $out

# 伺服器：原本在 server\ 讀 ..\office\；包裡遊戲檔在最上層，所以路徑改成 ..\（smoke.mjs 是開發用測試，不帶）
$serverOut = Join-Path $out 'server'
New-Item -ItemType Directory -Force $serverOut | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding $false
function Copy-Rewritten([string]$name, [string]$from, [string]$to) {
  $src = [IO.File]::ReadAllText((Join-Path $root "server\$name"), $utf8)
  if (-not $src.Contains($from)) { throw "server\$name 找不到「$from」，伺服器路徑寫法改了，請更新 build-html.ps1" }
  [IO.File]::WriteAllText((Join-Path $serverOut $name), $src.Replace($from, $to), $utf8)
}
Copy-Rewritten 'server.mjs' "'../office')" "'..')"
Copy-Rewritten 'bot.mjs' "from '../office/src/" "from '../src/"

$ascii = New-Object System.Text.ASCIIEncoding
[IO.File]::WriteAllText((Join-Path $out 'start-server.bat'), (@"
@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js not found. Install it from https://nodejs.org/ then run this again. & pause & exit /b 1)
start "" http://localhost:5180/
node server\server.mjs
pause
"@).Replace("`r`n", "`n").Replace("`n", "`r`n"), $ascii)

$utf8bom = New-Object System.Text.UTF8Encoding $true
[IO.File]::WriteAllText((Join-Path $out '說明.txt'), (@"
TOO MUCH 社畜的一天 — HTML 版（單人 + 多人）

【單人】
整包上傳到 itch.io（Kind of project 選 HTML），或任何網頁空間，開 index.html 就能玩。
這種靜態網頁沒有連線伺服器，主選單只會出現單人模式。

【多人】
開伺服器的那台電腦要裝 Node.js 18 以上（https://nodejs.org/），其他玩家只要瀏覽器。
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
"@).Replace("`r`n", "`n").Replace("`n", "`r`n"), $utf8bom)

New-ReleaseZip $out $zip   # index.html 在 zip 最上層（itch 要求）

$files = (Get-ChildItem $out -Recurse -File).Count
$mb = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "完成：$zip（$mb MB，$files 個檔案）"
