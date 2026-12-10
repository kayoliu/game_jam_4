# One Spin Too Many — 核心玩法原型 v0.1

PixiJS v8 從 CDN 載入，不需要 npm install。

## 執行

```powershell
python -m http.server 5173 --directory prototype
```

打開 http://localhost:5173 （要從專案根目錄 `C:\GameJam` 執行）。

## 玩法

- **SPIN**（空白鍵）：3 個滾輪各給一個指令，加進佇列。第 2 次 SPIN 起，每轉一次敵人就行動一次。
- **EXECUTE**（Enter）：依序執行所有指令，中途不能停；敵人死光後剩下的招式也照樣執行，可能把自己送下懸崖。
- 點佇列中兩格可以交換順序。R 重來。
- 敵人頭上顯示下一步意圖（⚔️ 攻擊／箭頭移動／💤 休息）。清空一波回復 1 HP，無限波次。

## 結構

- `src/game.js`：純規則，不依賴 PixiJS，每個動作回傳 events。
- `src/view.js`：PixiJS 畫面、動畫，播放 events。
- `src/main.js`：輸入與流程控制。

美術目前全是方塊加 emoji 佔位，之後替換成 Sprite 只需改 `view.js` 的 `makeCharacter`。
