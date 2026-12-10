// 週五升級卡片的圖示（kayo）：assets/ui/upgrade/<id>.svg，畫風跟商店圖示（assets/ui/shop）一致。
// 載入畫面時把 SVG 內容抓進記憶體，顯示時直接塞進卡片（轉輪每 70ms 換一張，不能每次都跟伺服器要圖）。
import { UPGRADES } from './progress3d.js';

const svgs = {};
let loading = null;
export function preloadUpgradeIcons() {
  loading ??= Promise.all(Object.keys(UPGRADES).map((id) => fetch(`assets/ui/upgrade/${id}.svg`)
    .then((r) => (r.ok ? r.text() : ''))
    .then((t) => { if (t.includes('<svg')) svgs[id] = t; })
    .catch(() => {})));
  return loading;
}
// 回傳可以直接放進 innerHTML 的圖示；圖沒載到就退回原本的 emoji
export const upgradeIconHtml = (id) => svgs[id] ?? UPGRADES[id].icon;
