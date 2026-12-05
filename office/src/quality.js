// 畫質檔位：手機（觸控 / 粗指標）自動用 low，桌機用 high。
// 網址 ?quality=low|high 可強制；目前檔位掛在 window.__quality 方便檢查（console 直接看）。
//   high：維持原本設定（像素比最高 2、不限幀率、2048 陰影圖）
//   low ：像素比最高 1.5（且依畫面縮放換算，不會比螢幕實際像素多太多）、30 fps、1024 陰影圖
const forced = new URLSearchParams(location.search).get('quality');
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0; // 判斷方式同 touch.js

const PROFILES = {
  high: { name: 'high', maxPixelRatio: 2, fps: 0, shadowSize: 2048 },
  low: { name: 'low', maxPixelRatio: 1.5, fps: 30, shadowSize: 1024 },
};

export const quality = PROFILES[forced === 'low' || forced === 'high' ? forced : (isTouch ? 'low' : 'high')];
quality.forced = forced === 'low' || forced === 'high';
window.__quality = quality;
