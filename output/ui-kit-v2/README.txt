Too Much 無文字 SVG UI 元件包 v2

四種狀態：體力 stamina（綠）、壓力 stress（紅）、考績 performance（藍）、老闆期待 expectation（金）。
卡片：普通、選取、警告、停用；急迫度徽章、工作站、鎖定、暫停、爛攤子、完成圓點、倒數與進度填色獨立。
按鈕：normal / hover / pressed / disabled。圖示可任意組合，鍵帽和文字請用 HTML。

面板使用 border:20px solid transparent; border-image:url(assets/task-normal.svg) 20 fill / 20px / 0 stretch; 不要將整張面板當作拉伸背景，否則切角會變形。
SVG 圖示使用 object-fit:contain。SVG 可無損放大，但非等比例拉伸仍會變形。
動態進度請使用 ui.css 的 track / fill，寬度限制 0–100%；這可保持固定高度和端點大小。fill SVG 另供靜態排版使用。
文字、數值、計時及互動邏輯由網頁提供；素材內無文字、無示範數值、透明背景。
preview.html 可直接開啟，不需伺服器或網路。示範按鈕只展示狀態，未接入遊戲。
manifest.json 列出尺寸與九宮格切片值。未修改遊戲來源或合併衝突。
