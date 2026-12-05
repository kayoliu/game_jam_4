# game_jam_4

Game Jam 4 遊戲網站

## Too Much 社畜拉霸

主題「Too Much」：老闆不斷派工作給你，你只有到下班前的時間；但你做得越快，老闆就給你越多。
橫向卡位戰鬥 + 拉霸機 + 肉鴿（roguelike）商店，用 [PixiJS v8](https://pixijs.com/) 製作。

### 執行

需要 Node.js 20 以上。

```bash
npm install
npm run dev      # 開發模式，瀏覽器打開終端機顯示的網址
npm run build    # 輸出到 dist/，可以直接上傳到 itch.io 或 GitHub Pages
npm run preview  # 預覽 build 結果
```

### 操作

- 空白鍵／「工作」按鈕：開始轉動，再按一次由左到右停下轉輪
- 「多開一個視窗」：這小時多 1 個轉輪，壓力 +10
- 視窗出現時，空白鍵或 Enter 等於按下主要按鈕
- 除錯：在瀏覽器 console 輸入 `__game.S` 查看目前狀態

### 玩法

- 工作會從老闆腳邊冒出來，每小時往你走一格；走到你面前還沒做完就逾期，考績 -6。
- 鍵盤打「程式」小蟲、文件打「報告」紙堆怪、電話打「客戶」電話怪，郵件打最近的任何一隻。
- 三個一樣 ×2，全部一樣 ×3。
- 每完成一份，老闆期待值 +1：之後派得更多、更急、更大份；期待值 4 以上，完成時一半機率當場追加。
- 摸魚會讓期待值下降，但老闆「巡視」時被抓到，考績 -6。
- 壓力 60 以上進入拚命模式，工作量 ×1.5；到 100 爆肝，這小時作廢。
- 18:00 下班領薪水、逛商店，撐過週五就贏。

### 專案結構

```
index.html            入口，載入字型
src/
  main.js             建立 Pixi Application、等比縮放
  config.js           ★ 所有數值、符號、工作名稱、老闆行動（企劃改這裡）
  state.js            遊戲狀態與純規則（產生工作、老闆 AI、商店上架）
  Game.js             遊戲流程：轉動 → 結算 → 工作前進 → 老闆行動 → 下班
  pixel.js            ★ 像素圖（文字陣列），美術可以直接改或換成 png
  audio.js            8-bit 音效（WebAudio 合成）
  ui.js               文字、按鈕、補間動畫小工具
  glyphs.js           自動產生的中文字清單（npm run glyphs）
  view/
    Background.js     紫色辦公室背景、會走的時鐘
    Hud.js            上方 HUD、訊息列、期待值、壓力瓶
    Lane.js           地格、玩家、老闆、工作小怪與頭上卡片
    Reels.js          木頭托盤上的拉霸轉輪
    Fx.js             飄字、光束、大字橫幅
    Overlay.js        開場／說明／下班／結局視窗、商店
scripts/glyphs.mjs    掃描 src 裡的中文字
```

### 常見修改

| 想改的東西 | 位置 |
|---|---|
| 難度、扣分、壓力、薪水 | `src/config.js` 的 `BAL` |
| 轉輪符號與效果說明 | `src/config.js` 的 `TOK`，效果邏輯在 `Game.js` 的 `resolve()` |
| 工作名稱、老闆台詞 | `src/config.js` 的 `NAMES`、`QUIPS` |
| 老闆派工機率 | `src/state.js` 的 `nextIntent()` |
| 工作份量 | `src/state.js` 的 `mkTask()` |
| 角色、圖示 | `src/pixel.js` |

新增中文文字後執行 `npm run glyphs`，讓字型預先載入這些字（`npm run build` 會自動執行）。
