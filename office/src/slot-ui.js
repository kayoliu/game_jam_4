// Presentation data for daily rewards; derived from the actual applied values.
export const dailyIcon = id => `assets/ui/comic/reward-${id}-v2.png`;

export function setDailyReel(reel, id) {
  let img = reel.querySelector('img');
  if (!img) { img = document.createElement('img'); img.alt = ''; reel.replaceChildren(img); }
  img.src = dailyIcon(id);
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
  }).map((reward, i) => ({ ...reward, image: dailyIcon(Object.keys(game.slot.values)[i]) }));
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
    const icon = document.createElement('img');
    icon.className = 'daily-icon'; icon.src = reward.image; icon.alt = '';
    const value = document.createElement('strong');
    value.textContent = reward.value;
    card.append(icon, title, value);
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
