// 畫質檔位：手機（觸控 / 粗指標）自動用 low，桌機用 high。
// 網址 ?quality=low|high 可強制；目前檔位掛在 window.__quality 方便檢查（console 直接看）。
//   high：維持原本設定（像素比最高 2、不限幀率、2048 陰影圖）
//   maxTexture：模型貼圖最長邊上限（角色模型原檔是 4096，一張就吃 85MB 顯示記憶體，手機四張直接爆 → 載入時縮小）
//   low ：像素比最高 1.5（且依畫面縮放換算，不會比螢幕實際像素多太多）、30 fps、1024 陰影圖
const forced = new URLSearchParams(location.search).get('quality');
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0; // 判斷方式同 touch.js

const PROFILES = {
  high: { name: 'high', maxPixelRatio: 2, fps: 0, shadowSize: 2048, maxTexture: 2048 },
  low: { name: 'low', maxPixelRatio: 1.5, fps: 30, shadowSize: 1024, maxTexture: 1024 },
};

export const quality = PROFILES[forced === 'low' || forced === 'high' ? forced : (isTouch ? 'low' : 'high')];
quality.forced = forced === 'low' || forced === 'high';
window.__quality = quality;
