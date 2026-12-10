# 打包共用：只複製 3D 版會用到的檔案（build-itch.ps1 / build-multiplayer.ps1 用 . 載入）
# 不會帶進去的：2D 版（index.html、game.js、main.js、view.js）、調參面板、模型預覽 / 比較頁、README、design\、
#   沒用到的模型和原尺寸大圖（清單在 $ReleaseExclude）。專案根目錄的 AI 金鑰、fal 使用說明本來就不在 office\ 裡。
# 新增素材後如果遊戲裡讀不到，多半是被下面的清單排除了。

$ReleaseExclude = @(
  'src/game.js', 'src/main.js', 'src/view.js',      # 2D 版
  'src/tunepanel3d.js', 'vendor/lil-gui/*',         # F1 調參面板（上架版不載入）
  'assets/office_bg.png', 'assets/office_bg_clean.png',            # 2D 版背景
  'assets/player.glb', 'assets/player_flat.glb', 'assets/player_flat_raw.glb', 'assets/player_lowpoly.glb',  # 舊主角 / 模型預覽頁用
  'assets/models/models.example.json',
  'assets/models/coworkers/*_rig.glb',              # 同事改用 *_mixamo.glb
  'assets/ui/comic/promotion-title-*-v1.png',       # 升職標題只用 -900 縮圖版
  '*.md'                                            # 說明文件
)

function Test-ReleaseExcluded([string]$rel) {
  foreach ($pat in $ReleaseExclude) { if ($rel -like $pat) { return $true } }
  return $false
}

# 把 office\ 的 3D 版複製到 $Dest；$Flags 是要加進 html 的 window 旗標（例如 'TOO_MUCH_RELEASE'）
function Copy-Game3D([string]$Office, [string]$Dest, [string[]]$Flags) {
  New-Item -ItemType Directory -Force $Dest | Out-Null
  $base = (Resolve-Path $Office).Path.TrimEnd('\') + '\'
  $files = @(Get-ChildItem (Join-Path $Office 'src'), (Join-Path $Office 'vendor'), (Join-Path $Office 'assets') -Recurse -File)
  $files += Get-ChildItem $Office -Filter 'ui-*.css'
  $files += Get-Item (Join-Path $Office 'manifest.webmanifest')
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($base.Length).Replace('\', '/')
    if (Test-ReleaseExcluded $rel) { continue }
    $to = Join-Path $Dest $rel
    New-Item -ItemType Directory -Force (Split-Path -Parent $to) | Out-Null
    Copy-Item $f.FullName $to
  }
  # 3d.html → 加旗標，存成 3d.html（職位試玩連結用）和 index.html（入口）
  $utf8 = New-Object System.Text.UTF8Encoding $false
  $html = [IO.File]::ReadAllText((Join-Path $Office '3d.html'), $utf8)
  if ($html -notmatch '<head>') { throw '3d.html 找不到 <head>' }
  $js = ($Flags | ForEach-Object { "window.$_ = true;" }) -join ' '
  $html = $html -replace '<head>', "<head>`n  <script>$js</script>"
  [IO.File]::WriteAllText((Join-Path $Dest '3d.html'), $html, $utf8)
  [IO.File]::WriteAllText((Join-Path $Dest 'index.html'), $html, $utf8)
}

# 打包前最後檢查：不該出現的東西出現就停下來
function Assert-CleanRelease([string]$Dir) {
  $bad = Get-ChildItem $Dir -Recurse -File | Where-Object {
    $_.Name -match '^(key\.txt|\.env.*|.*\.key|.*\.pem)$' -or $_.Name -like '*AI使用說明*' -or $_.Name -like '*參加者*' -or $_.Extension -eq '.md'
  }
  if ($bad) { throw ('打包內容有不該出現的檔案：' + (($bad | ForEach-Object FullName) -join ', ')) }
  $hit = Get-ChildItem $Dir -Recurse -File -Include *.js, *.mjs, *.html, *.json, *.css | Select-String -Pattern 'FAL_KEY|fal_key|sk-[A-Za-z0-9]{20,}' -List
  if ($hit) { throw ('打包內容疑似含金鑰：' + (($hit | ForEach-Object Path) -join ', ')) }
}

# 壓縮 $Dir 裡的檔案；$Prefix 不是空字串時，zip 裡最上層會多一層這個資料夾
# 不用 Compress-Archive：Windows PowerShell 5.1 會寫成反斜線路徑，Linux 上解壓會壞掉
function New-ReleaseZip([string]$Dir, [string]$Zip, [string]$Prefix = '') {
  if (Test-Path $Zip) { Remove-Item $Zip -Force }
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
  $archive = [IO.Compression.ZipFile]::Open($Zip, 'Create')
  try {
    $base = (Resolve-Path $Dir).Path.TrimEnd('\') + '\'
    foreach ($file in Get-ChildItem $Dir -Recurse -File) {
      $name = $file.FullName.Substring($base.Length).Replace('\', '/')
      if ($Prefix) { $name = "$Prefix/$name" }
      [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $name, 'Optimal')
    }
  } finally { $archive.Dispose() }
}
