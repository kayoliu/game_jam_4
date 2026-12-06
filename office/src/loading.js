// 開場載入畫面（kayo）：一進頁面就蓋住，等 3D 模型和介面圖片載完才收起來。
// 外框（#loading）和隨機背景圖寫在 3d.html 最前面，這樣主程式（three.js）還沒下載完就看得到。
//   const loading = createLoading();  loading.wait(view.modelsReady);  loading.images([...]);
import { loadProgress } from './models.js';

const MIN_SHOW = 600;      // 至少顯示多久（毫秒），避免一閃而過
const MAX_WAIT = 30000;    // 最多等多久：網路很慢或有檔案卡住，時間到就先讓玩家進去（模型載好會自己換上）

export function createLoading() {
  const el = document.getElementById('loading');
  if (!el) return { wait() {}, images() {}, done: Promise.resolve() };
  const fill = el.querySelector('.ld-fill'), text = el.querySelector('.ld-text');
  const t0 = performance.now();
  const waits = [];
  let imgTotal = 0, imgDone = 0, shown = 0, closed = false;
  let finish;
  const done = new Promise((r) => { finish = r; });

  function render() {
    if (closed) return;
    const total = loadProgress.total + imgTotal;
    const p = total ? (loadProgress.done + imgDone) / total : 0;
    shown = Math.max(shown, Math.min(1, p)); // 只往前走（途中總數增加時不倒退）
    fill.style.width = `${(shown * 100).toFixed(0)}%`;
    text.textContent = `載入中 ${(shown * 100).toFixed(0)}%`;
  }
  loadProgress.onChange = render;

  function close() {
    if (closed) return;
    closed = true;
    loadProgress.onChange = null;
    fill.style.width = '100%';
    text.textContent = '載入完成';
    el.classList.add('ld-out');
    setTimeout(() => { el.remove(); finish(); }, 450);
  }

  // 等全部登記的工作做完（失敗也算做完：模型載入失敗會退回方塊版）
  let timer = null;
  function check() {
    clearTimeout(timer);
    const mine = waits.length;
    timer = setTimeout(() => {
      Promise.allSettled(waits).then(() => {
        if (waits.length !== mine) return; // 等的期間又有新的登記進來
        setTimeout(close, Math.max(0, MIN_SHOW - (performance.now() - t0)));
      });
    }, 0);
  }
  setTimeout(close, MAX_WAIT);

  return {
    done,
    wait(promise) { waits.push(Promise.resolve(promise)); check(); },
    // 先把介面圖片抓下來（拉霸圖示、商店圖、結算圖），進遊戲時才不會空白一下
    images(urls) {
      for (const url of urls) {
        imgTotal++;
        waits.push(new Promise((res) => {
          const img = new Image();
          img.onload = img.onerror = () => { imgDone++; render(); res(); };
          img.src = url;
        }));
      }
      render();
      check();
    },
  };
}
