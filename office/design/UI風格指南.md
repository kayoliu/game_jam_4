# TOO MUCH — 美式卡通 UI v1

2026-12-05 使用者核定：海報衍生美式卡通 UI，場內常駐文字減少。後續製作其他畫面時先讀本檔，並同時附上以下兩張參考圖。

## 參考與實作

- [遊戲 UI 風格圖](comic-v1/gameplay-style-reference.png)：構圖、面板層級、按鈕與色彩的主要參考。此圖為 imagegen 生成概念圖，文字、任務與數值不代表實際規則。
- [海報參考](comic-v1/poster-style-reference.png)：TOO MUCH 角色氣質、暖色、粗描邊與立體光影。
- [獨立元件預覽](comic-v1/components.html)：16 個無文字 SVG，可直接開啟或由遊戲伺服器瀏覽。
- 實際資產：`../assets/ui/comic/`；樣式與色彩變數：`../ui-comic.css`。
- 舊工作站圖示維持 `../assets/ui/lowpoly/`，工作卡與場內必須使用同一組圖示，規格見 [工作提示 ICON 規格](工作提示ICON規格.md)。

## 視覺規格

### 每日獎勵圖示修正 v2

使用者指出原 SVG 太扁平，與立體示意不符。正式每日拉霸現改用 `assets/ui/comic/reward-{stress,pass,speed,stamina}-v2.png`：透明背景、圓潤低多邊形 3D 玩具材質、左上暖光、厚邊及自身陰影。轉輪和效果卡共用同檔，卡片以 120px 圖框呈現。原 SVG 僅留作舊版，後續不可當成此組獎勵的風格基準。PNG 是高解析點陣圖，不宣稱能無限放大。

生成工具：內建 imagegen。參考 `comic-v1/daily-slot-preview-v2.png`。共用提示詞：ONE isolated game UI reward icon, TRUE transparent background, rounded faceted low-poly 3D toy rendering, warm soft upper-left key light, ambient occlusion, beveled edges, dimensional highlights, NOT flat vector or outlined clipart; centered complete object with small padding, no floor, panel, text or numbers. 個別主題：紫色單隻運動鞋（奶油白鞋底與三條鞋帶）、金色厚邊票券（三條刻槽與人像）、閉眼微笑橘衣金色盤腿冥想人物、薄荷綠奶油白邊框金色閃電電池。

每日拉霸 v2 已依 [新版示意](comic-v1/daily-slot-preview-v2.png) 套用：紅金轉輪框、獨立獎勵圖示、大數值、全部生效文案及獨立有效期限徽章。樣式位於 `../ui-daily-comic.css`，`reward-stress/pass/speed/stamina.svg` 為同時用於轉輪與效果卡的無文字 SVG。相同獎勵合併顯示實際總值；全部自動生效，不做三選一。無甩鍋券時省略券到期文案；局外隱藏場內 HUD 與名稱，進場後恢復。

| 用途 | 色彩 |
|---|---|
| 深色輪廓 | `#28171c` |
| 奶油白文字、次要按鈕 | `#fff0cf` |
| 選取、主要操作、工作負荷 | `#ffc52f` |
| 急件、危險、逾時 | `#ff6054` |
| 體力 | `#55e6a2` |
| KPI | `#35d9ea` |
| 壓力 | 橘色 `#ff873b` |
| 面板 | 深紫褐半透明 `rgba(39,25,30,.78)` |

使用 2–3 px 深色或奶油白描邊、頂部亮邊、向下 3–5 px 硬陰影，圓角 14–18 px。按鈕可略有立體感；面板不可成為厚重不透明大框。文字採粗體繁體中文系統字型，數字清楚，不使用圖片內文字作為正式 UI。

標準舞台 1376 × 768。HUD 76 px 高；工作序列橫排位於上方，容許水平捲動；操作鈕在右下。畫面中央不加常駐任務卡。背景從四周深色淡入透明。手機維持舞台比例並沿用原觸控操作。

## 元件與狀態

- `task-normal/selected/warning.svg`：工作卡底板。選取用金黃，急件與爛攤子用紅色，警告優先。
- `button-gold/cream/dark.svg`：主要、次要、第三層操作。hover 增亮、按下向下位移 3 px、disabled 降透明度，鍵盤焦點金黃外框。
- `meter-track.svg`、四個 `fill-*.svg`：條形背景與填色；動態寬度由遊戲控制。
- `icon-stamina/stress/work/switch/camera.svg`：64 × 64 向量圖示。
- SVG 為依概念圖重製的獨立向量元件，不是含背景的矩形裁圖。可無損縮放；變更長寬比時優先保留圓角，用 CSS 或九宮格切片，不拉伸圖示。
- 正式 UI 的文字、倒數、數值、狀態全部綁定現有遊戲資料，不照抄概念圖的示意數值。

## 場內提示

平常僅留工作站圖示、工作數量、目標／急件提示。靠近時才顯示工作站名稱及既有操作提示。同事名稱與狀態在靠近時出現；多人玩家名稱保持顯示以辨識隊友。教學、失敗與短暫事件提示保留。不要把非任務工作站完全隱藏，避免新玩家找不到咖啡或休息區。

## 後續生圖提示詞

使用 imagegen 內建工具，附上本目錄兩張風格圖及目標畫面的最新遊戲截圖。以截圖為構圖基準，指定：

> TOO MUCH American animated office-comedy UI. Preserve the supplied gameplay scene, camera and object positions. Cream bold Traditional Chinese typography, dark plum-brown ink outlines, warm gold primary actions, coral red urgent states, mint stamina and cyan KPI. Translucent charcoal panels, 2–3 px crisp borders, cream top highlights and short hard extrusion shadows. Compact horizontal task queue at the top, controls at bottom right, unobstructed central playfield. No persistent in-world text labels. Use the gameplay reference for UI hierarchy and the poster for color and personality. Do not introduce new mechanics or copy placeholder values from the concept art. For separate assets: one component per file, no baked text or numbers, true transparent background, consistent lighting and border weight.

目前替換範圍：遊戲內 HUD、工作卡、操作鈕、場內提示、每日拉霸、行事曆、下班商店與週五升級拉霸。局外三畫面樣式集中在 `../ui-comic-screens.css`，共用 comic SVG 按鈕；資料與規則仍由遊戲提供。主選單與失敗結算尚未換版。

## 局外畫面參考（2026-12-05，已依方向套用）

使用內建 imagegen，附上本指南的遊戲風格圖與海報，生成以下三張獨立預覽。均為 16:9 美式卡通 UI，深青辦公室背景、奶油白粗體、深紫褐半透明面板及金黃主要操作。價格與結算數字僅供排版示意，實作讀取遊戲資料。使用者已指示替換；正式畫面保留真實 3D 辦公室作背景，商品依現有遊戲動態顯示（包含四張以上商品），不照抄概念圖的商品數量或額外道具。

- [行事曆](comic-v1/calendar-preview-v1.png)：五日橫排、金框標示當日，職級進度與永久加成分區，下方開始工作按鈕。
- [下班商店](comic-v1/shop-preview-v1.png)：上方結算與錢包，中間三商品，永久／明天限定徽章，效果與價格分開，下方重新進貨／下班回家。
- [週五升級](comic-v1/weekly-upgrade-preview-v1.png)：三選一永久升級；每卡獨立好處、代價、選擇鈕及鍵盤提示。技能效果依現行 progress3d.js 的第二台螢幕、滑輪椅、降噪耳機製作。
