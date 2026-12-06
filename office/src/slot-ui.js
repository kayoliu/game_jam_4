// Presentation data for daily rewards; derived from the actual applied values.
export const dailyIcon = id => `assets/ui/comic/reward-${id}-v2.png`;


// 拉霸圖示先畫進記憶體裡的 canvas（kayo）：之後轉輪和結果卡片都從這裡「複製畫面」，同步完成、不用再跟伺服器要圖。
// 原本每次都是新的 <img src>：手機上每換一張就重新下載 / 解碼一次（轉輪每 70ms 換一張 × 3 格），
// 結果卡片的圖排在後面，要等一陣子才出現。
const ICON_IDS = ['pass', 'stress', 'stamina', 'speed'];
const ICON_PX = 256;
const masters = {};
let preloading = null;
export function preloadDailyIcons() {
  preloading ??= Promise.all(ICON_IDS.map((id) => new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = ICON_PX;
      c.getContext('2d').drawImage(img, 0, 0, ICON_PX, ICON_PX);
      masters[id] = c;
      res();
    };
    img.onerror = () => res(); // 載不到：之後退回 <img>
    img.src = dailyIcon(id);
  })));
  return preloading;
}
// 把圖示畫到 el 裡的那一格（canvas）；圖還沒準備好就退回 <img>，載好後自己補上
function paintIcon(holder, id, cls = '') {
  const m = masters[id];
  if (!m) {
    preloadDailyIcons().then(() => { if (masters[id] && holder.dataset.icon === id) paintIcon(holder, id, cls); });
    holder.dataset.icon = id;
    let img = holder.querySelector(':scope > img.icon-img');
    if (!img) { img = document.createElement('img'); img.alt = ''; img.className = `icon-img ${cls}`; holder.querySelector(':scope > canvas.icon-img')?.remove(); holder.prepend(img); }
    img.src = dailyIcon(id);
    return;
  }
  holder.dataset.icon = id;
  let c = holder.querySelector(':scope > canvas.icon-img');
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = ICON_PX;
    c.className = `icon-img ${cls}`;
    holder.querySelector(':scope > img.icon-img')?.remove();
    holder.prepend(c);
  }
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, ICON_PX, ICON_PX);
  ctx.drawImage(m, 0, 0);
}

export function setDailyReel(reel, id) {
  paintIcon(reel, id);
  reel.setAttribute('aria-label', { pass: '甩鍋券', stress: '壓力上限', stamina: '體力上限', speed: '移動速度' }[id]);
}

export function dailyRewardCards(game) {
  return Object.entries(game.slot.values).map(([id, value]) => {
    switch (id) {
      case 'pass': return { icon: '🎫', title: '甩鍋券', value: `${value} 張`, lines: ['自動用券，免怨氣、抓包與告狀'] };
      case 'stress': return { icon: '🧘', title: '壓力上限', value: `+${value}`, lines: ['壓力耗體較少'] };
      case 'stamina': return { icon: '🔋', title: '體力上限', value: `+${value}`, lines: ['滿體力開工'] };
      case 'speed': return { icon: '👟', title: '移動速度', value: `+${Math.round(value * 100)}%`, lines: ['走、跑皆加速'] };
      default: throw new Error(`Unknown daily reward: ${id}`);
    }
  }).map((reward, i) => ({ ...reward, id: Object.keys(game.slot.values)[i], image: dailyIcon(Object.keys(game.slot.values)[i]) }));
}

export function renderDailyRewards(view) {
  const rewards = dailyRewardCards(view.game);
  const area = document.createElement('section');
  area.className = 'daily-results';
  view.overBody.textContent = '已生效 · 下班失效';
  const grid = document.createElement('div');
  grid.className = 'daily-grid';
  grid.style.setProperty('--reward-count', rewards.length);
  for (const reward of rewards) {
    const card = document.createElement('article');
    card.className = 'daily-effect';
    const title = document.createElement('h3');
    title.textContent = reward.title;
    const value = document.createElement('strong');
    value.textContent = reward.value;
    card.append(title, value);
    paintIcon(card, reward.id, 'daily-icon'); // 放在卡片最前面
    for (const line of reward.lines) {
      const text = document.createElement('p'); text.textContent = line; card.append(text);
    }
    grid.append(card);
  }
  const status = document.createElement('p');
  status.className = 'daily-net';
  status.setAttribute('aria-live', 'polite');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'daily-start';
  // Stop capture-based mobile tap-to-continue from firing a second action.
  button.addEventListener('pointerup', e => e.stopPropagation());
  button.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  button.addEventListener('click', () => {
    if (view.game.mode !== 'daySlot' || !view.slotDone || view.netWaiting) return;
    view.onSpace?.();
  });
  area.append(grid, status, button);
  view.cardsEl.append(area);
  updateDailyAction(view);
}

export function updateDailyAction(view) {
  const button = view.cardsEl.querySelector('.daily-start');
  if (!button) return;
  const waiting = !!view.netWaiting;
  button.disabled = waiting || !!(view.net && !view.net.connected);
  const label = document.createElement('span');
  label.innerHTML = view.net ? (waiting ? '等待隊友' : '準備上班') : '<span class="ui-direction" aria-hidden="true">▶</span> 開始上班';
  button.replaceChildren(label);
  if (!waiting) { const key = document.createElement('kbd'); key.textContent = 'SPACE'; button.append(key); }
  view.cardsEl.querySelector('.daily-net').textContent = view.net ? view.netReadyLine() : '';
}
