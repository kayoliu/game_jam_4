// Three.js 3D 畫面：讀 Game 的狀態來畫，events 播成演出。介面和 view.js 相同。
// 場景用方塊拼出的低多邊形辦公室，配置對照 game.js 的 OBSTACLES / STATIONS（1 單位 = 40 像素）。
// 文字類 UI（HUD、工作單、對話泡泡、計時條）是 DOM，投影到 3D 位置上。
import * as THREE from 'three';
import { createOfficeBanner } from './office-banner.js';
import { buildCopier, buildCooler, buildCoffeeBar, buildFileCabinet, buildSupplyShelf, buildTelephoneDesk, buildOfficeChair, buildPlanter, buildWastebasket, buildExecutiveDesk, buildExecutiveBookcase } from './service-furniture.js';
import { makeOfficeBoss, updateBossPose } from './boss-look.js';
import { W, H, STATIONS, TASK_TYPES, OBSTACLES, TUNE, URGENCY, BOSS_DOOR, COWORKERS, TRAITS, DAY_NAMES } from './game3d.js';
import { RANKS, CARD_TIERS, SLOT_SYMBOLS, UPGRADES, POCKET_ITEMS, effectText } from './progress3d.js';
import { preloadUpgradeIcons, upgradeIconHtml } from './upgrade-icons.js';
import { renderDailyRewards, updateDailyAction, setDailyReel } from './slot-ui.js';
import { sfx } from './sfx.js';
import { WorkGameView } from './work-game-view.js';
import { isLeadWork, leadWorkStatus } from './lead-work.js';
import { isManagementCard, MANAGEMENT } from './management-practice.js';
import { isWorkDelivery } from './work-minigames.js';
import { loadManifest, attachCharacter, setCharAnim, replaceProp, instance, preloadAnims, limitFurnitureShadows } from './models.js';
import { quality } from './quality.js';

// 是不是觸控裝置：查詢物件只建一次，每幀讀 .matches 就好（原本每幀重建六次）
const COARSE = matchMedia('(pointer: coarse)');

const S = 40;
const CAT_WALK_PAW_SPEED = 0.18; // juwan_cat.glb Juwan_Walk：步幅 0.072 m ÷ 著地 0.4 s（1 倍速、模型單位）
const wx =(x) => (x - W / 2) / S;
const wz = (y) => (y - H / 2) / S;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const PROMOTION_ART = {
  '正職員工': 'staff-green',
  '資深專員': 'senior',
  '組長': 'lead-purple',
  '經理': 'manager-gold',
};
// 升職橫幅：用縮過的 900px 版（原檔 1774px、每張 1.1–1.5MB，橫幅只顯示 2.8 秒，手機上來不及載）
const promotionSrc = (art) => 'assets/ui/comic/promotion-title-' + art + '-v1-900.png';
const lerp = (a, b, t) => a + (b - a) * t;
const WORK_ICON = {
  pc: 'computer', cabinet: 'cabinet', printer: 'printer', phone: 'phone', boss: 'boss-desk', meeting: 'target', coworker: 'target',
};
const DIE_FACES = [
  { turn: [0, 0], dots: [4] }, { turn: [0, 90], dots: [0, 8] },
  { turn: [90, 0], dots: [0, 4, 8] }, { turn: [-90, 0], dots: [0, 2, 6, 8] },
  { turn: [0, -90], dots: [0, 2, 4, 6, 8] }, { turn: [0, 180], dots: [0, 2, 3, 5, 6, 8] },
];
const playerDieHtml = DIE_FACES.map(({ turn: [x, y], dots }) =>
  `<span class="die-face" style="transform:rotateX(${x}deg) rotateY(${y}deg) translateZ(var(--die-half))">` +
    Array.from({ length: 9 }, (_, i) => `<i${dots.includes(i) ? ' class="pip"' : ''}></i>`).join('') +
  '</span>').join('');
const workIcon = (station) => `assets/ui/lowpoly/icon-${WORK_ICON[station]}.svg`;
const ROOM = { x0: 62, x1: 1313, y0: 90, y1: 722 };
const WALL_H = 3.2;

// 工作時面向哪裡（rotation.y，0 = 面向鏡頭 +z）
const JUMP_T = 0.42; // 完成工作跳一下的時間
const WORK_IMPACT_T = 0.26;
const FACE = { pc: Math.PI, boss: Math.PI, coffee: Math.PI, printer: 0, phone: Math.PI / 2, cooler: Math.PI / 2 };

// ---------- 卡通風格：色階著色 ----------
// 光影只分三階（暗 / 中 / 亮），邊界俐落
const TOON_GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toonMat = (p = {}) => new THREE.MeshToonMaterial({ gradientMap: TOON_GRAD, ...p });

// ---------- 小工具 ----------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, toonMat({ color, ...opts }));
  return matCache.get(key);
}
const BOX = new THREE.BoxGeometry(1, 1, 1);

// y 是底部高度
function box(parent, w, h, d, m, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(BOX, typeof m === 'number' ? mat(m) : m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// 用背景圖像素座標放方塊（x0, y0 = 左上，w, d = 寬深，h = 高度單位）
function pbox(parent, x0, y0, w, d, h, m, yb = 0, shadow = true) {
  return box(parent, w / S, h, d / S, m, wx(x0 + w / 2), yb, wz(y0 + d / 2), shadow);
}
function cyl(parent, rt, rb, h, m, x, y, z, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof m === 'number' ? mat(m) : m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

// ---------- 時間流逝：窗外景色 + 打光 ----------
// 窗景用的城市天際線（固定亂數種子，每次開都一樣）；座標 = 背景 x / 2，y 往下
const SKYLINE = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blds = [], stars = [], clouds = [];
  for (const far of [true, false]) {
    for (let x = -10; x < 700;) {
      const w = 8 + Math.floor(rnd() * (far ? 18 : 14));
      const h = far ? 10 + Math.floor(rnd() * 8) : 5 + Math.floor(rnd() * 11);
      const wins = [];
      for (let wy = 2; wy < h - 1; wy += 2) for (let wxp = 1; wxp < w - 1; wxp += 2) wins.push({ x: wxp, y: wy, t: rnd() });
      blds.push({ x, w, h, far, wins });
      x += w + (far ? 0 : Math.floor(rnd() * 6));
    }
  }
  for (let i = 0; i < 90; i++) stars.push({ x: Math.floor(rnd() * 700), y: Math.floor(rnd() * 14) });
  for (let i = 0; i < 7; i++) clouds.push({ x: rnd() * 760, y: 3 + Math.floor(rnd() * 7), w: 12 + Math.floor(rnd() * 12), speed: 0.4 + rnd() * 0.6 });
  return { blds, stars, clouds };
})();

// 一天的色調關鍵格（g.minutes：0 = 09:00，540 = 18:00）
const SKY_KEYS = [
  { m: 0, top: 0x7fb6e6, bot: 0xd4ecf6, sun: 0xfff0d8, sunI: 2.5, hemi: 0xfff3dd, hemiI: 1.5, bld: 0x8a9ab0, bldFar: 0xaebccc, cloud: 0xffffff },
  { m: 180, top: 0x55a5ee, bot: 0xbfe4f8, sun: 0xffffff, sunI: 2.8, hemi: 0xfffaf0, hemiI: 1.6, bld: 0x8494aa, bldFar: 0xa9b8ca, cloud: 0xffffff },
  { m: 360, top: 0x6a9cd6, bot: 0xf0dcb4, sun: 0xffe2b0, sunI: 2.6, hemi: 0xfff0d8, hemiI: 1.45, bld: 0x7a8298, bldFar: 0xa4a8b8, cloud: 0xfff4e0 },
  { m: 470, top: 0x4c68a8, bot: 0xffaa5c, sun: 0xffa050, sunI: 2.5, hemi: 0xffd8b0, hemiI: 1.2, bld: 0x5a5470, bldFar: 0x8a7890, cloud: 0xffc890 },
  { m: 515, top: 0x2a3270, bot: 0xff6a3a, sun: 0xff7038, sunI: 1.9, hemi: 0xe0a8a0, hemiI: 1.0, bld: 0x342c48, bldFar: 0x5a4060, cloud: 0xff8a70 },
  { m: 540, top: 0x121838, bot: 0x7a3458, sun: 0xff5a28, sunI: 0.9, hemi: 0x9a9ac8, hemiI: 1.0, bld: 0x1e1a30, bldFar: 0x352a48, cloud: 0x5a4060 },
];
const _ca = new THREE.Color(), _cb = new THREE.Color();
const _projV = new THREE.Vector3(), _heatRed = new THREE.Color(0xff5a4a);
function skyAt(min) {
  const m = Math.max(0, Math.min(540, min));
  let i = 0;
  while (i < SKY_KEYS.length - 2 && m > SKY_KEYS[i + 1].m) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (m - a.m) / (b.m - a.m)));
  const out = { m };
  for (const k of Object.keys(a)) {
    if (k === 'm') continue;
    if (k.endsWith('I')) out[k] = a[k] + (b[k] - a[k]) * t;
    else out[k] = _ca.setHex(a[k]).lerp(_cb.setHex(b[k]), t).getHex();
  }
  return out;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- 像素臉 ----------
// 16x16 像素表情：k 黑、w 白、b 汗、p 黑眼圈、m 嘴巴、r 腮紅、s 蒸氣白
const FACE_PAL = { k: '#1a1414', w: '#ffffff', b: '#5ab8ff', p: '#7a4a6a', m: '#b0302a', r: '#ff8a80', s: '#ffffff' };
const E = '................';
const FACES = {
  normal: [E, E, E, E, E, E, E,
    '....kk....kk....', '....kk....kk....', E, E,
    '.......kk.......', E, E, E, E],
  happy: [E, E, E, E, E, E, E,
    '....kk....kk....', '...k..k..k..k...', E, '...r........r...',
    '......kkkk......', '.......mm.......', E, E, E],
  sweat: [E, E, E,
    '..............b.', '.............bbb', '...kkk....kkk.bb', E,
    '....kk....kk....', '....kk....kk....', E, E,
    '......kkkk......', E, E, E, E],
  tired: [E, E, E, E, E, E, E,
    '...kkkk..kkkk...', '....pp....pp....', '....pp....pp....', E,
    '.......kk.......', E, E, E, E],
  panic: [E, E, 'b..............b',
    'bb............bb', 'bb............bb', E,
    '...wwww..wwww...', '...wkkw..wkkw...', '...wkkw..wkkw...', '...wwww..wwww...', E,
    '......kkkk......', '......kmmk......', '......kkkk......', E, E],
  dizzy: [E, E, E, E, E, E,
    '...kkkk..kkkk...', '...k..k..k..k...', '...k.kk..k.kk...', '...k.....k......', E, E,
    '.....k.kk.k.....', '....k.k..k.k....', E, E],
  angry: [E, E, E, E,
    '..kk........kk..', '....kk....kk....', E,
    '....kk....kk....', '....kk....kk....', E, E,
    '......kkkk......', '.....k....k.....', E, E, E],
  stern: [E, E, E, E, E,
    '...kkkk..kkkk...', E,
    '....kk....kk....', '....kk....kk....', E, E, E, E, E, E, E],
};
const faceCache = new Map();
function faceTex(kind) {
  if (!faceCache.has(kind)) {
    faceCache.set(kind, canvasTex(16, 16, (c) => {
      FACES[kind].forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.') return;
        c.fillStyle = FACE_PAL[ch];
        c.fillRect(x, y, 1, 1);
      }));
    }));
  }
  return faceCache.get(kind);
}

// ---------- 方塊角色 ----------
function makeChar(pal, big = 1) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mats = [];
  const M = (c) => { const m = toonMat({ color: c }); mats.push(m); return m; };
  const skin = M(pal.skin), shirt = M(pal.shirt), pants = M(pal.pants), shoe = M(pal.shoe), hair = M(pal.hair), tie = M(pal.tie);
  const jacket = pal.jacket ? M(pal.jacket) : null;

  const leg = (sx) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.17, 0.75, 0);
    body.add(g);
    box(g, 0.27, 0.66, 0.3, pants, 0, -0.66, 0);
    box(g, 0.29, 0.12, 0.38, shoe, 0, -0.75, 0.04);
    return g;
  };
  const legL = leg(-1), legR = leg(1);

  box(body, 0.72, 0.8, 0.42, jacket ?? shirt, 0, 0.75, 0);
  if (jacket) box(body, 0.24, 0.62, 0.02, shirt, 0, 0.92, 0.215, false);
  box(body, 0.08, 0.5, 0.02, tie, 0, 0.98, 0.225, false);
  box(body, 0.1, 0.08, 0.03, tie, 0, 1.44, 0.225, false);

  const arm = (sx) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.47, 1.5, 0);
    body.add(g);
    box(g, 0.21, 0.62, 0.25, jacket ?? shirt, 0, -0.62, 0);
    box(g, 0.19, 0.14, 0.22, skin, 0, -0.76, 0);
    return g;
  };
  const armL = arm(-1), armR = arm(1);

  const head = new THREE.Group();
  head.position.set(0, 1.55, 0);
  body.add(head);
  box(head, 0.82, 0.78, 0.76, skin, 0, 0, 0);
  const faceKind = pal.bald ? 'stern' : 'normal';
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.78), toonMat({ map: faceTex(faceKind), transparent: true, alphaTest: 0.5 }));
  face.position.set(0, 0.39, 0.382);
  head.add(face);
  if (pal.bald) {
    box(head, 0.9, 0.3, 0.6, hair, 0, 0.3, -0.12);
    box(head, 0.3, 0.08, 0.03, hair, 0, 0.17, 0.39, false); // 小鬍子
  } else {
    box(head, 0.9, 0.24, 0.84, hair, 0, 0.7, 0);
    box(head, 0.9, 0.62, 0.16, hair, 0, 0.2, -0.38);
    box(head, 0.12, 0.45, 0.7, hair, -0.44, 0.35, -0.04);
    box(head, 0.12, 0.45, 0.7, hair, 0.44, 0.35, -0.04);
    box(head, 0.32, 0.16, 0.08, hair, -0.22, 0.6, 0.38);
    box(head, 0.22, 0.2, 0.08, hair, 0.12, 0.56, 0.38);
    box(head, 0.18, 0.18, 0.18, hair, 0.28, 0.9, -0.1); // 亂翹
  }
  root.scale.setScalar(big);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);
  return { root, body, skinMat: skin, legL, legR, armL, armR, head, face, faceKind, baseFace: faceKind, mats, height: 2.45 * big, heading: 0, walkT: 0, jumpT: 0, squashT: 0, exprT: 0, expr: null, stepN: 0 };
}

const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class View3D {
  constructor(game) {
    this.game = game;
    this.tickets = new Map();
    this.floats = [];
    this.particles = [];
    this.debug = false;
    this.hitstop = 0;
    this.shake = 0;
    this.camMode = 0; // 0 = 全景（微跟隨），1 = 近距離跟隨
    this.pixel = true;
    this.propSlots = { plant: [], chair: [], trash: [] }; // 可被 .glb 換掉的家具
  }

  // 讀 assets/models/models.json，把列出的角色 / 家具換成 .glb，並放上額外道具
  async loadModels() {
    const man = await loadManifest();
    if (!man) return;
    const jobs = [];
    jobs.push(instance({ file: 'CreamCRT_v1.glb', scale: 1 }).then(inst => {
      if (!inst) return;
      for (const slot of this.staffDesks) {
        const desk = inst.object.clone();
        desk.name = 'CreamCRT_Workstation';
        desk.scale.set(1.10, 1, 1.10);
        desk.position.set(wx(slot.centerX), 0, wz(slot.front - 48.4));
        this.scene.add(desk);
        slot.fallback.visible = false;
        if (slot.mine) this.creamDesk = desk;
        // Move the existing props onto the smaller top, keeping their mesh sizes.
        for (const prop of slot.props) {
          prop.position.x = desk.position.x + (prop.position.x - desk.position.x) * 0.83;
          prop.position.z = desk.position.z + (prop.position.z - wz(slot.front - slot.depth / 2)) * 0.78;
        }
      }
      this.stack.position.set(wx(322), 1.0, wz(172));
    }));
    const ch = man.characters ?? {};
    const chars = { player: this.player, boss: this.boss };
    for (const [id, v] of Object.entries(this.coworkerViews)) chars[id] = v;
    for (const [id, c] of Object.entries(chars)) {
      const isCoworker = id in this.coworkerViews;
      const spec = c.modelSpec ?? ch[id] ?? (isCoworker ? ch.coworker : null);
      if (!spec) continue;
      const characterSpec = id === 'player' || isCoworker
        ? { ...spec, animFiles: { ...spec.animFiles, pet: 'anims/petting_animal.fbx' } }
        : spec;
      preloadAnims(characterSpec);
      jobs.push(attachCharacter(c, characterSpec));
    }
    for (const [kind, spec] of Object.entries(man.replace ?? {})) {
      const heights = { plant: 1.9, chair: 1.6, trash: 0.8 };
      for (const g of this.propSlots[kind] ?? []) jobs.push(replaceProp(g, spec, heights[kind]));
    }
    for (const p of man.props ?? []) {
      jobs.push(instance(p, 1).then((inst) => {
        if (!inst) return;
        inst.object.position.x = wx(p.x);
        inst.object.position.z = wz(p.y);
        this.scene.add(inst.object);
      }));
    }
    await Promise.all(jobs);
    console.log(`[models] 完成，處理 ${jobs.length} 個項目`);
  }

  init(stage) {
    this.stage = stage;
    // iPhone 瀏海 / 動態島 / 底部橫條：用 safe-area 量出被遮住的寬度，畫面只放在安全範圍內
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;'
      + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
    const fit = () => {
      const cs = getComputedStyle(probe);
      const t = parseFloat(cs.paddingTop) || 0, r = parseFloat(cs.paddingRight) || 0;
      const b = parseFloat(cs.paddingBottom) || 0, l = parseFloat(cs.paddingLeft) || 0;
      // 底部橫條那一條只是地板，畫面可以延伸過去（觸控按鈕自己會避開）
      const aw = innerWidth - l - r, ah = innerHeight - t;
      // 螢幕比 16:9 寬（手機橫拿）→ 畫面跟著變寬，左右不留黑邊；高度固定 768，鏡頭看得更寬
      const SW = Math.round(Math.min(H * 2.3, Math.max(W, H * aw / ah)));
      const s = Math.min(aw / SW, ah / H);
      if (SW !== this.SW) {
        this.SW = SW;
        stage.style.width = `${SW}px`;
        if (this.renderer) this.applyPixel();
        if (this.camera) { this.camera.aspect = SW / H; this.camera.updateProjectionMatrix(); }
      }
      // 低畫質檔：畫布解析度跟著畫面縮放比 s 換算，縮放變了就重算
      if (this.stageScale !== s) {
        this.stageScale = s;
        if (this.renderer && quality.name === 'low') this.applyPixel();
      }
      stage.style.left = `${l + aw / 2}px`;
      stage.style.top = `${t + ah / 2}px`;
      stage.style.transform = `translate(${-SW * s / 2}px, ${-H * s / 2}px) scale(${s})`;
    };
    fit();
    addEventListener('resize', fit);
    addEventListener('orientationchange', () => setTimeout(fit, 300)); // iOS 轉向後 safe-area 晚一點才更新

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false });
    // 手機記憶體吃緊時瀏覽器會把 WebGL 整個收走（畫面變黑）：擋掉預設行為才有機會自己復原；
    // 幾秒內沒回來就顯示「點一下重新載入」
    r.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[view] WebGL context lost');
      this.glLost = true;
      clearTimeout(this.glLostTimer);
      this.glLostTimer = setTimeout(() => { if (this.glLost) this.showGlLost(); }, 4000);
    });
    r.domElement.addEventListener('webglcontextrestored', () => {
      console.warn('[view] WebGL context restored');
      this.glLost = false;
      clearTimeout(this.glLostTimer);
      this.glLostEl?.remove();
      this.glLostEl = null;
      r.shadowMap.needsUpdate = true;
    });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    stage.prepend(r.domElement);
    this.applyPixel();

    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c12);
    this.camera = new THREE.PerspectiveCamera(36, this.SW / H, 0.5, 200);
    this.camPos = new THREE.Vector3(0, 26, 19);
    this.camTarget = new THREE.Vector3(0, 0, 0.6);

    this.hemi = new THREE.HemisphereLight(0xfff3dd, 0x8a6a50, 1.5);
    scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
    sun.position.set(-9, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize); // 手機 1024（太陽每幀在動、角色也在動，不能停更新）
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 60 });
    sun.shadow.bias = -0.0008;
    scene.add(sun, sun.target);

    this.buildRoom();
    this.buildFurniture();
    this.buildBossOffice();
    limitFurnitureShadows(scene);
    this.buildStations();
    this.buildDebug();

    this.player = makeChar({ skin: 0xf1c7a0, shirt: 0xeef0f4, pants: 0x2b2f3a, shoe: 0x111111, hair: 0x5a3a22, tie: 0xb03a3a });
    this.boss = makeOfficeBoss(makeChar, box, cyl);
    scene.add(this.player.root, this.boss.root);
    instance({ file: 'juwan_cat.glb' }, 0.95, { character: true }).then((model) => {
      if (!model) return;
      const mixer = new THREE.AnimationMixer(model.object);
      const actions = {};
      for (const [state, name] of Object.entries({ rest: 'Juwan_Idle_Breathe', walk: 'Juwan_Walk', pet: 'Juwan_Pet_Nuzzle' })) {
        actions[state] = mixer.clipAction(THREE.AnimationClip.findByName(model.animations, name));
      }
      // 走路循環在 1 倍速時腳掌往後推 0.18 m/s（模型單位）；換算成世界速度後讓腳掌貼地不滑
      const modelScale = model.object.children[0].children[0].scale.x;
      actions.walk.timeScale = (TUNE.catSpeed / S) / (CAT_WALK_PAW_SPEED * modelScale);
      this.officeCat = { root: model.object, mixer, actions, state: null };
      scene.add(model.object);
    });

    // 同事：站在自己桌前，可以甩鍋的對象
    this.coworkerViews = {};
    for (const c of this.game.coworkers) {
      const v = makeChar({ skin: 0xf1c7a0, shirt: c.shirt, pants: 0x2b2f3a, shoe: 0x111111, hair: c.hair, tie: c.shirt });
      v.modelSpec = c.modelSpec;
      v.root.position.set(wx(c.x), 0, wz(c.y));
      const ring = new THREE.Mesh(new THREE.RingGeometry(c.r / S - 0.07, c.r / S, 40), new THREE.MeshBasicMaterial({ color: 0xce93d8, transparent: true, opacity: 0.35, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(wx(c.hx ?? c.x), 0.02, wz(c.hy ?? c.y));
      ring.visible = false; // 甩鍋改用 G 鍵 / 甩鍋搖桿，不用走到座位旁，地上不畫像工作站的圈
      scene.add(v.root, ring);
      v.ring = ring;
      this.coworkerViews[c.id] = v;
      // 自己手上的工作：桌上的紙堆
      const desk = { aming: [232, 168], mei: [652, 168], chen: [446, 440] }[c.id] ?? [c.x, c.y - 120];
      v.stack = new THREE.Group();
      v.stack.position.set(wx(desk[0]), 1.0, wz(desk[1]));
      scene.add(v.stack);
      v.reams = [];
      for (let i = 0; i < 6; i++) {
        const r = box(v.stack, 0.7, 0.14, 0.9, i % 2 ? 0xfafafa : 0xf0ede4, (Math.random() - 0.5) * 0.1, i * 0.15, (Math.random() - 0.5) * 0.1);
        r.rotation.y = (Math.random() - 0.5) * 0.3;
        r.castShadow = false;
        r.visible = false;
        v.reams.push(r);
      }
    }

    // 粒子（紙片）
    this.particleGeo = new THREE.PlaneGeometry(0.2, 0.26);

    this.modelsReady = this.loadModels();

    this.bindDom();
    this.onChoose = null; // main3d.js 設定：點卡片時呼叫
    this.onSpace = null;  // main3d.js 設定：點按鈕時呼叫（等同空白鍵）
    this.shownMode = null; // 目前畫面顯示的是哪個階段（main3d.js 發現不一樣就呼叫 showStage）
  }

  // WebGL 被收走又沒自己回來：蓋一層提示，點一下重新載入（這一輪的進度不會留下來）
  showGlLost() {
    if (this.glLostEl) return;
    const el = this.glLostEl = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;background:rgba(10,12,18,.92);color:#fff;font:700 22px "PingFang TC","Microsoft JhengHei",sans-serif;text-align:center;padding:24px;';
    el.textContent = '📱 手機記憶體不足，畫面被系統收走了。點一下重新載入';
    el.addEventListener('pointerup', () => location.reload());
    document.body.appendChild(el);
  }

  applyPixel() {
    // 高畫質：dpr 最高 2（原樣）。低畫質：畫布像素 = 螢幕實際像素（dpr 最高 1.5）；
    // stage 會被 CSS 縮小 s 倍（手機約 0.5），原本畫布比螢幕多好幾倍像素
    const q = this.pixel ? 0.5
      : quality.name === 'low' ? Math.min(1.5, Math.max(0.4, (this.stageScale ?? 1) * Math.min(devicePixelRatio, quality.maxPixelRatio)))
      : Math.min(devicePixelRatio, 2);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round((this.SW ?? W) * q), Math.round(H * q), false);
    this.renderer.domElement.classList.toggle('pixel', this.pixel);
  }
  togglePixel() { this.pixel = !this.pixel; this.applyPixel(); }

  // ---------- 房間 ----------
  buildRoom() {
    const scene = this.scene;
    const room = new THREE.Group();
    scene.add(room);

    // 外圍地面
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), mat(0x15161d));
    outside.rotation.x = -Math.PI / 2;
    outside.position.y = -0.02;
    room.add(outside);

    // 地磚
    const tileTex = canvasTex(32, 32, (c) => {
      c.fillStyle = '#d9ae84'; c.fillRect(0, 0, 32, 32);
      c.fillStyle = '#d2a57a'; c.fillRect(2, 2, 28, 28);
      c.fillStyle = '#ddb48b'; c.fillRect(3, 3, 12, 12);
      c.fillStyle = '#b98d64'; c.fillRect(0, 0, 32, 1); c.fillRect(0, 0, 1, 32);
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    const fw = (ROOM.x1 - ROOM.x0) / S, fd = (ROOM.y1 - ROOM.y0) / S;
    tileTex.repeat.set(fw / 1.7, fd / 1.7);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), toonMat({ map: tileTex, color: 0xe2e2e2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(wx((ROOM.x0 + ROOM.x1) / 2), 0, wz((ROOM.y0 + ROOM.y1) / 2));
    floor.receiveShadow = true;
    room.add(floor);

    const trim = 0xa98262, base = 0x859e94;
    // 後牆（老闆辦公室那段另外蓋）：開兩扇窗，太陽從窗外照進來
    this.windows = [];
    this.wallWithWindows(room, ROOM.x0, 893, [[290, 530], [745, 875]]);
    pbox(room, ROOM.x0, ROOM.y0 - 2, 893 - ROOM.x0, 4, 0.35, base);
    pbox(room, ROOM.x0 - 4, ROOM.y0 - 18, 893 - ROOM.x0 + 4, 22, 0.18, trim, WALL_H);
    // 左右牆
    pbox(room, ROOM.x0 - 18, ROOM.y0 - 18, 18, ROOM.y1 - ROOM.y0 + 36, WALL_H, 0xe5d8bf);
    pbox(room, ROOM.x1, ROOM.y0 - 18, 18, ROOM.y1 - ROOM.y0 + 36, WALL_H, 0xe5d8bf);
    // Sage wainscot and narrow oak rails continue around the public room.
    pbox(room, ROOM.x0, ROOM.y0 - 3, 831, 5, .91, base);
    pbox(room, ROOM.x0, ROOM.y0 - 4, 831, 7, .075, trim, .91);
    for (const x of [ROOM.x0 - 4, ROOM.x1 - 1]) {
      pbox(room, x, ROOM.y0, 5, ROOM.y1 - ROOM.y0, .91, base);
      pbox(room, x - 1, ROOM.y0, 7, ROOM.y1 - ROOM.y0, .075, trim, .91);
    }
    for (const x of [ROOM.x0 - 18, ROOM.x1]) {
      pbox(room, x, ROOM.y0 - 18, 18, ROOM.y1 - ROOM.y0 + 36, .12, trim, WALL_H);
    }
    // 前牆：矮牆 + 門口
    pbox(room, ROOM.x0 - 18, ROOM.y1, 630 - ROOM.x0 + 18, 18, 0.5, base);
    pbox(room, 752, ROOM.y1, ROOM.x1 + 18 - 752, 18, 0.5, base);
    pbox(room, 632, ROOM.y1 - 10, 118, 40, 0.03, 0xc0392b, 0, false); // 紅地毯

    // Left corner cloth banner, clear of the adjacent wall fixture and window.
    const banner = createOfficeBanner();
    banner.position.set(wx(127), 2.15, wz(ROOM.y0 + 3));
    room.add(banner);

    // 牆上的畫、白板、時鐘
    const paint = canvasTex(48, 24, (c) => {
      c.fillStyle = '#8fc3e6'; c.fillRect(0, 0, 48, 24);
      c.fillStyle = '#5f9e4f'; c.beginPath(); c.moveTo(0, 24); c.lineTo(14, 9); c.lineTo(26, 18); c.lineTo(36, 6); c.lineTo(48, 16); c.lineTo(48, 24); c.fill();
      c.fillStyle = '#fff6c0'; c.fillRect(38, 3, 4, 4);
    });
    pbox(room, 560, ROOM.y0 - 2, 130, 3, 0.95, 0xaf8966, 1.55);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.75), toonMat({ map: paint }));
    pic.position.set(wx(625), 2.02, wz(ROOM.y0 + 2));
    room.add(pic);
    pbox(room, 187, ROOM.y0 - 4, 76, 5, .83, base, 1.74);
    pbox(room, 190, ROOM.y0 - 1, 70, 3, 0.7, 0xf7f7f7, 1.8);
    pbox(room, 196, ROOM.y0, 58, 2, 0.08, 0x9aa7c7, 2.25, false);
    const clock = cyl(room, 0.32, 0.32, 0.06, 0xfafafa, wx(720), 2.3, wz(ROOM.y0 + 1), 16);
    clock.rotation.x = Math.PI / 2;
    // 時鐘指針：跟著遊戲時間轉
    const hand = (len, w) => {
      const p = new THREE.Group();
      p.position.set(wx(720), 2.33, wz(ROOM.y0 + 1) + 0.04);
      box(p, w, len, 0.015, 0x222222, 0, -0.04, 0, false);
      room.add(p);
      return p;
    };
    this.clockHands = { h: hand(0.2, 0.05), m: hand(0.28, 0.03) };
  }

  // 有窗的牆：窗洞真的挖空（陽光從洞裡照進來），洞裡貼一張會隨時間變色的窗景
  wallWithWindows(parent, xa, xb, wins) {
    const wall = 0xf0e4c8, frame = 0xb28b68, y0 = ROOM.y0 - 14;
    const SILL = 1.2, HEAD = 2.95;
    let x = xa;
    for (const [w0, w1] of wins) {
      pbox(parent, x, y0, w0 - x, 14, WALL_H, wall);
      pbox(parent, w0, y0, w1 - w0, 14, SILL, wall);
      pbox(parent, w0, y0, w1 - w0, 14, WALL_H - HEAD, wall, HEAD);
      // 窗框：窗台凸出來一點、上框、兩側、中間直櫺
      pbox(parent, w0 - 8, y0, w1 - w0 + 16, 22, 0.08, frame, SILL - 0.08);
      pbox(parent, w0 - 6, y0, w1 - w0 + 12, 18, 0.1, frame, HEAD);
      pbox(parent, w0 - 6, y0, 6, 18, HEAD - SILL, frame, SILL);
      pbox(parent, w1, y0, 6, 18, HEAD - SILL, frame, SILL);
      pbox(parent, (w0 + w1) / 2 - 3, y0 + 4, 6, 6, HEAD - SILL, frame, SILL);
      pbox(parent, w0, y0 + 4, w1 - w0, 6, 0.05, frame, SILL + (HEAD - SILL) * 0.62);
      // 窗景（像素畫，每分鐘重畫一次）
      const cw = Math.round((w1 - w0) / 2), ch = Math.round((HEAD - SILL) * S / 2);
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      const view = new THREE.Mesh(new THREE.PlaneGeometry((w1 - w0) / S, HEAD - SILL), new THREE.MeshBasicMaterial({ map: tex }));
      view.position.set(wx((w0 + w1) / 2), (SILL + HEAD) / 2, wz(y0 + 12));
      parent.add(view);
      this.windows.push({ ctx: canvas.getContext('2d'), tex, cw, ch, px: w0 / 2 });
      x = w1;
    }
    pbox(parent, x, y0, xb - x, 14, WALL_H, wall);
  }

  // 畫一扇窗看出去的景色：天空漸層、太陽、雲、遠方大樓（傍晚亮燈）、星星
  drawWindow(win, s) {
    const { ctx: c, cw, ch, px } = win;
    const grad = c.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, s.top);
    grad.addColorStop(1, s.bot);
    c.fillStyle = grad;
    c.fillRect(0, 0, cw, ch);
    if (s.stars > 0) {
      c.fillStyle = `rgba(255,250,220,${s.stars})`;
      for (const st of SKYLINE.stars) {
        const sx = st.x - px;
        if (sx >= 0 && sx < cw && st.y < ch * 0.5) c.fillRect(sx, st.y, 1, 1);
      }
    }
    // 太陽：下午才從窗戶上方出現，18:00 沉到大樓後面
    const sx = s.sunX - px, sy = s.sunY;
    if (sx > -12 && sx < cw + 12 && sy < ch + 8) {
      c.fillStyle = s.glow;
      c.beginPath(); c.arc(sx, sy, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = s.disc;
      c.beginPath(); c.arc(sx, sy, 5, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = s.cloud;
    for (const cl of SKYLINE.clouds) {
      const cx = ((cl.x + s.drift * cl.speed) % 760) - 40 - px;
      if (cx < -40 || cx > cw + 40) continue;
      c.fillRect(Math.round(cx), cl.y, cl.w, 3);
      c.fillRect(Math.round(cx) + 3, cl.y - 2, cl.w - 8, 2);
    }
    for (const b of SKYLINE.blds) {
      const bx = b.x - px;
      if (bx + b.w < 0 || bx > cw) continue;
      const top = ch - b.h;
      c.fillStyle = b.far ? s.bldFar : s.bld;
      c.fillRect(bx, top, b.w, b.h);
      if (b.far) continue;
      for (const wd of b.wins) {
        if (wd.t < s.lit) { c.fillStyle = '#ffd36a'; c.fillRect(bx + wd.x, top + wd.y, 1, 1); }
      }
    }
  }

  // 依遊戲時間調整：太陽方向 / 顏色、窗景、檯燈、時鐘指針、快下班的提示
  updateDaylight(min, dt) {
    const g = this.game;
    const sky = this.sky = skyAt(min);
    const m = sky.m;
    // 太陽從前左（早上）繞到後右（傍晚），越晚越低 → 窗洞的光斑越拉越長
    const az = -0.6 + 3.35 * (m / 540);
    const el = m < 180 ? 0.61 + 0.59 * (m / 180) : 1.2 - 1.07 * ((m - 180) / 360);
    this.sun.position.set(Math.sin(az) * Math.cos(el) * 30, Math.sin(el) * 30, Math.cos(az) * Math.cos(el) * 30);
    this.sun.color.setHex(sky.sun);
    // 檯燈 17:00 前後陸續亮起
    const lamp = smooth(450, 530, m);
    for (const l of this.lamps ?? []) {
      l.light.intensity = lamp * 6;
      l.bulbMat.color.setHex(_ca.setHex(0x555044).lerp(_cb.setHex(0xfff1b0), lamp).getHex());
    }
    // 時鐘
    const total = 540 + min;
    this.clockHands.m.rotation.z = -((total % 60) / 60) * Math.PI * 2;
    this.clockHands.h.rotation.z = -((total % 720) / 720) * Math.PI * 2;
    // 窗景每過一遊戲分鐘重畫一次
    const key = Math.floor(m);
    if (key !== this.skyKey) {
      this.skyKey = key;
      const hx = (n) => hex(n);
      const sunT = Math.min(1, Math.max(0, (m - 290) / 250));
      const s = {
        top: hx(sky.top), bot: hx(sky.bot), cloud: hx(sky.cloud), bld: hx(sky.bld), bldFar: hx(sky.bldFar),
        disc: hx(_ca.setHex(0xfffbe8).lerp(_cb.setHex(0xff6a2a), smooth(380, 540, m)).getHex()),
        glow: `rgba(255,${Math.round(220 - 110 * sunT)},120,0.35)`,
        sunX: 250 - 40 * sunT, sunY: -12 + 44 * sunT,
        drift: m * 0.6, lit: smooth(460, 540, m) * 0.85, stars: smooth(505, 540, m) * 0.9,
      };
      for (const w of this.windows) { this.drawWindow(w, s); w.tex.needsUpdate = true; }
    }
    // 快下班：17:00 / 17:30 提示，HUD 時鐘變暖色
    if (min < (this.lastMin ?? 0) - 1) this.duskSaid = {};
    this.lastMin = min;
    this.duskSaid ??= {};
    if (g.mode === 'play' && !g.over && !g.overtime) {
      if (min >= 480 && !this.duskSaid[480]) { this.duskSaid[480] = true; sfx.phase(); this.showBanner('再撐一小時！', 0xffb74d, 2.2, '17:00'); }
      if (min >= 510 && !this.duskSaid[510]) { this.duskSaid[510] = true; sfx.phase(); this.showBanner('最後 30 分鐘！', 0xff8a65, 2.2, '17:30'); }
    }
    this.hud.clock.style.color = m >= 480 ? (m >= 510 && Math.floor(performance.now() / 400) % 2 ? '#ff8a65' : '#ffb74d') : '';
  }

  // ---------- 家具 ----------
  desk(x0, y0, w, d, opts = {}) {
    const fallback = new THREE.Group();
    this.scene.add(fallback);
    let g = fallback;
    const wood = 0xb8733d, dark = 0x8a4f26, top = 1.0;
    pbox(g, x0, y0, w, d, 0.1, wood, top - 0.1);
    pbox(g, x0 + 6, y0 + 6, 62, d - 12, top - 0.1, dark);
    for (let i = 0; i < 3; i++) {
      pbox(g, x0 + 10, y0 + d - 8, 54, 3, 0.24, 0xa5643a, 0.08 + i * 0.29, false);
      pbox(g, x0 + 32, y0 + d - 6, 10, 3, 0.05, 0xd8b26a, 0.2 + i * 0.29, false);
    }
    pbox(g, x0 + w - 16, y0 + 6, 10, d - 12, top - 0.1, dark);
    pbox(g, x0 + 68, y0 + 8, w - 84, 5, 0.6, dark, 0.3);
    const cx = x0 + w / 2 + 10;
    // CRT 螢幕
    pbox(g, cx - 28, y0 + 10, 56, 42, 0.85, 0xd9d1b8, top);
    pbox(g, cx - 20, y0 + 6, 40, 12, 0.6, 0xc9c0a5, top + 0.1);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.62), new THREE.MeshBasicMaterial({ color: opts.mine ? 0x3fbf6f : 0x1f5a3a }));
    scr.position.set(wx(cx), top + 0.45, wz(y0 + 52) + 0.01);
    g.add(scr);
    if (opts.mine) this.myScreen = scr;
    pbox(g, cx - 28, y0 + 60, 56, 16, 0.06, 0xe4e0d4, top);
    pbox(g, cx + 34, y0 + 64, 9, 12, 0.06, 0xe4e0d4, top);
    // 主機
    pbox(g, x0 + w - 48, y0 + d - 34, 26, 30, 1.1, 0xd9d1b8);
    // 桌上雜物
    const propGroup = new THREE.Group();
    (opts.mine ? fallback : this.scene).add(propGroup);
    g = propGroup;
    this.staffDesks?.push({ fallback, props: opts.mine ? [] : propGroup.children,
      centerX: x0 + w / 2, front: y0 + d, depth: d, mine: opts.mine });
    if (opts.binders) opts.binders.forEach((c, i) => pbox(g, x0 + 10 + i * 10, y0 + 12, 8, 30, 0.75, c, top));
    if (opts.papers) {
      for (let i = 0; i < opts.papers; i++) pbox(g, x0 + (opts.binders ? 52 : 14) + (i % 2) * 2, y0 + 16 + (i % 3), 36, 44, 0.06, i % 2 ? 0xfafafa : 0xeeeeea, top + i * 0.06);
    }
    if (opts.lamp) {
      const lx = x0 + w - 30;
      cyl(g, 0.16, 0.2, 0.06, 0x333333, wx(lx), top, wz(y0 + 24));
      pbox(g, lx - 2, y0 + 22, 4, 4, 0.7, 0x333333, top);
      const shade = cyl(g, 0.08, 0.24, 0.24, 0x2c2c2c, wx(lx - 6), top + 0.58, wz(y0 + 30));
      shade.rotation.z = 0.5;
      // 傍晚才亮的燈泡 + 點光源（一開始就放好、強度 0，之後不用重編 shader）
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x555044 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulbMat);
      bulb.position.set(wx(lx - 12), top + 0.62, wz(y0 + 30));
      g.add(bulb);
      const light = new THREE.PointLight(0xffc070, 0, 7, 1.6);
      light.position.set(wx(lx - 14), top + 0.5, wz(y0 + 32));
      g.add(light);
      (this.lamps ??= []).push({ light, bulbMat });
    }
    pbox(g, x0 + 22, y0 + d - 34, 26, 20, 0.02, 0xfafafa, top, false);
    if (opts.note) pbox(g, cx - 40, y0 + 48, 10, 10, 0.02, 0xfff176, top, false);
  }

  // Repeated props share geometry and materials but have independent transforms.
  propInstance(kind, variant, build, x, y) {
    this.propTemplates ??= new Map();
    if (!this.propTemplates.has(variant)) {
      const template = new THREE.Group();
      template.name = variant;
      build(template);
      this.propTemplates.set(variant, template);
    }
    const group = this.propTemplates.get(variant).clone();
    group.position.set(wx(x), 0, wz(y));
    this.scene.add(group);
    this.propSlots[kind].push(group);
    return group;
  }

  chair(x, y, rot = Math.PI, executive = false) {
    const chair = this.propInstance('chair', executive ? 'ExecutiveChair' : 'StaffChair',
      group => buildOfficeChair(group, executive), x, y);
    chair.rotation.y = rot;
    return chair;
  }

  trash(x, y) {
    return this.propInstance('trash', 'Wastebasket', buildWastebasket, x, y);
  }

  plant(x, y, scale = 1) {
    const plant = this.propInstance('plant', 'Planter', buildPlanter, x, y);
    plant.scale.setScalar(scale);
    return plant;
  }
  buildFurniture() {
    const g = this.scene;
    // 上排三張桌子（中間那張是你的）
    this.staffDesks = [];
    this.desk(68, 100, 202, 118, { papers: 4, lamp: true });
    this.desk(276, 100, 202, 118, { mine: true, note: true, binders: [0x1e5aa8, 0x2e8b57, 0xe0a030] });
    this.desk(484, 100, 202, 118, { binders: [0xc0392b, 0x1e5aa8, 0x2a3f8f], papers: 2, lamp: true });
    // 中排兩張
    this.desk(68, 372, 202, 112, { binders: [0xc0392b, 0x2e8b57, 0x1e5aa8], papers: 3 });
    this.desk(276, 372, 202, 112, { papers: 6 });
    for (const { seat: [x, y] } of COWORKERS) this.chair(x, y + 6).scale.y = 0.75;
    this.myChair = this.chair(448, 270, Math.PI + 0.7); // 你的椅子被推開了（坐下寫程式時會滑過來）
    this.myChair.userData.home = { pos: this.myChair.position.clone(), rot: this.myChair.rotation.y };
    this.chair(170, 520);

    // 你桌上的工作堆：工作越多疊越高
    this.stack = new THREE.Group();
    this.stack.position.set(wx(312), 1.0, wz(176));
    g.add(this.stack);
    this.reams = [];
    for (let i = 0; i < 14; i++) {
      const r = box(this.stack, 0.85, 0.15, 1.05, i % 2 ? 0xfafafa : 0xf0ede4, (Math.random() - 0.5) * 0.12, i * 0.16, (Math.random() - 0.5) * 0.12);
      r.rotation.y = (Math.random() - 0.5) * 0.25;
      r.visible = false;
      this.reams.push(r);
    }

    [[100, 312], [516, 450], [722, 172], [1135, 436], [585, 690]].forEach(([x, y]) => this.trash(x, y));
    [[861, 254], [1275, 255], [1284, 499], [1276, 667], [100, 667]].forEach(([x, y]) => this.plant(x, y));

    const stationGroup = (name, x, y) => {
      const station = new THREE.Group();
      station.name = name;
      station.position.set(wx(x), 0, wz(y));
      g.add(station);
      return station;
    };
    buildFileCabinet(stationGroup('FileCabinetLeft', 792, 152), 0xc67f69);
    buildFileCabinet(stationGroup('FileCabinetRight', 860, 152), 0x889eb8);
    pbox(g, 772, 132, 30, 22, 0.25, 0xc89b5e, 2.1);
    this.plant(860, 150, 0.45).position.y = 2.1;

    this.printerLight = buildCopier(stationGroup('Copier', 256, 655));
    buildSupplyShelf(stationGroup('PaperShelf', 396, 675), 2.20, false);
    buildSupplyShelf(stationGroup('BinderShelf', 496, 675), 2.50, true);
    this.jug = buildCooler(stationGroup('WaterCooler', 1071, 398));
    buildCoffeeBar(stationGroup('CoffeeBar', 1239, 400));
    this.phone = buildTelephoneDesk(stationGroup('TelephoneStation', 1000, 528));
    this.chair(1160, 640, Math.PI * 0.85);
  }

  buildBossOffice() {
    const g = this.scene;
    const wall = 0xe5d6bb, trim = 0x805c49, wallH = 2.6;
    const fy = 262; // 前牆
    // 後牆 + 左牆
    this.wallWithWindows(g, 893, ROOM.x1, [[975, 1245]]);
    pbox(g, 889, ROOM.y0 - 18, ROOM.x1 - 889, 22, 0.18, trim, WALL_H);
    pbox(g, 893, ROOM.y0, 12, fy - ROOM.y0 + 12, wallH, wall);
    pbox(g, 889, ROOM.y0, 20, fy - ROOM.y0 + 14, 0.14, trim, wallH);
    // 前牆：門（950–1020）、窗（1050–1300）
    pbox(g, 893, fy, 57, 12, wallH, wall);
    pbox(g, 1020, fy, 30, 12, wallH, wall);
    pbox(g, 1300, fy, ROOM.x1 - 1300, 12, wallH, wall);
    pbox(g, 1050, fy, 250, 12, 0.9, wall);
    pbox(g, 950, fy, 70, 12, wallH - 2.25, wall, 2.25);
    pbox(g, 1050, fy, 250, 12, wallH - 2.2, wall, 2.2);
    pbox(g, 889, fy - 2, ROOM.x1 - 889, 16, 0.14, trim, wallH);
    pbox(g, 893, fy + 10, ROOM.x1 - 893, 4, 0.3, trim, 0, false);
    // Brass rail and walnut panels below the glazed partition.
    pbox(g, 1050, fy + 12, 250, 2, .58, 0x916e57, .25, false);
    for (const x of [1056, 1115, 1175, 1235, 1293])
      pbox(g, x, fy + 14, 3, 2, .57, trim, .25, false);
    pbox(g, 1050, fy + 14, 250, 2, .055, 0xc7a46f, .80, false);
    // 窗框 + 玻璃
    pbox(g, 1046, fy - 2, 258, 16, 0.08, 0x8a4f26, 0.9);
    pbox(g, 1046, fy - 2, 258, 16, 0.08, 0x8a4f26, 2.14);
    for (const x of [1046, 1171, 1296]) pbox(g, x, fy - 2, 8, 16, 1.3, 0x8a4f26, 0.9);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(250 / S, 1.24), toonMat({ color: 0xbfe3f2, transparent: true, opacity: 0.35 }));
    glass.position.set(wx(1175), 1.55, wz(fy + 6));
    g.add(glass);

    // 門（以門軸旋轉）
    const door = this.door = new THREE.Group();
    door.position.set(wx(950), 0, wz(fy + 10));
    box(door, 70 / S, 2.25, 0.1, 0x795742, 70 / S / 2, 0, 0);
    box(door, 70 / S - 0.3, 0.9, 0.02, 0x9a7860, 70 / S / 2, 0.25, 0.06, false);
    box(door, 70 / S - 0.3, 0.6, 0.02, 0x9a7860, 70 / S / 2, 1.3, 0.06, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xe0b040));
    knob.position.set(70 / S - 0.18, 1.05, 0.08);
    door.add(knob);
    const plateTex = canvasTex(48, 16, (c) => {
      c.fillStyle = '#d4a63a'; c.fillRect(0, 0, 48, 16);
      c.strokeStyle = '#7a5410'; c.strokeRect(0.5, 0.5, 47, 15);
      c.fillStyle = '#5a3a08'; c.font = 'bold 12px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BOSS', 24, 9);
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), toonMat({ map: plateTex }));
    plate.position.set(70 / S / 2, 1.78, 0.085);
    door.add(plate);
    g.add(door);
    this.doorAngle = 0;

    // 室內
    const desk = new THREE.Group();
    desk.name = 'ExecutiveDesk';
    desk.position.set(wx(1170), 0, wz(150));
    buildExecutiveDesk(desk);
    g.add(desk);
    this.chair(1150, 108, 0, true);
    this.plant(1270, 140, 0.8);
    const bookcase = new THREE.Group();
    bookcase.name = 'ExecutiveBookcase';
    bookcase.position.set(wx(935), 0, wz(170));
    buildExecutiveBookcase(bookcase);
    g.add(bookcase);
  }

  // ---------- 工作站地面標記 / 標籤 ----------
  buildStations() {
    this.stationViews = {};
    for (const [id, s] of Object.entries(STATIONS)) {
      const r = s.r / S;
      const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.15, depthWrite: false }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 40), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.8, depthWrite: false }));
      for (const m of [fill, ring]) {
        m.rotation.x = -Math.PI / 2;
        m.position.set(wx(s.x), 0.02, wz(s.y));
        this.scene.add(m);
      }
      this.stationViews[id] = { fill, ring };
    }
  }

  buildDebug() {
    this.debugGroup = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true });
    for (const [x, y, w, h] of OBSTACLES) {
      const b = new THREE.Mesh(BOX, m);
      b.scale.set(w / S, 0.3, h / S);
      b.position.set(wx(x + w / 2), 0.15, wz(y + h / 2));
      this.debugGroup.add(b);
    }
    this.debugGroup.visible = false;
    this.scene.add(this.debugGroup);
  }

  // ---------- DOM ----------
  bindDom() {
    this.workGames = new WorkGameView(this, this.stage);
    const $ = (id) => document.getElementById(id);
    this.ui = $('worldUi');
    const el = (cls, html = '') => {
      const d = document.createElement('div');
      d.className = 'wui ' + cls;
      d.innerHTML = html;
      this.ui.appendChild(d);
      return d;
    };
    this.el = el;
    this.labels = {};
    this.catLabel = el('stroke');
    this.catLabel.hidden = true;
    for (const [id, s] of Object.entries(STATIONS)) {
      const icon = WORK_ICON[id]
        ? `<span class="station-icon"><img src="${workIcon(id)}" alt=""><img class="station-urgent" src="assets/ui/lowpoly/icon-urgent.svg" alt=""><img class="station-target" src="assets/ui/lowpoly/icon-target.svg" alt=""></span>`
        : `<span class="station-emoji">${s.icon}</span>`;
      this.labels[id] = el('slabel', `${icon}<span class="station-name">${s.name}</span><b></b>`);
    }
    this.meterEl = el('', '<div class="m-bg"><div class="m-zone"></div><div class="m-perf"></div><div class="m-needle"></div></div><div class="m-pips"></div>');
    this.meterEl.id = 'meter';
    this.meterParts = {
      bg: this.meterEl.querySelector('.m-bg'), zone: this.meterEl.querySelector('.m-zone'),
      perf: this.meterEl.querySelector('.m-perf'), needle: this.meterEl.querySelector('.m-needle'), pips: this.meterEl.querySelector('.m-pips'),
    };
    this.holdEl = el('', '<div></div>');
    this.holdEl.id = 'hold';
    this.meetingPanel = el('lead-panel', '<strong></strong><progress max="1"></progress>');
    this.conferencePanel = el('lead-panel conference-panel', '<strong></strong><progress max="1"></progress>');
    this.conferenceSpeech = el('lead-panel conference-speech', '<span></span><b></b>');
    this.conferenceDuel = document.createElement('div');
    this.conferenceDuel.className = 'conference-duel';
    this.conferenceDuel.hidden = true;
    this.conferenceDuel.innerHTML = `<strong></strong><div class="conference-duel-scores">
      <div><span>老闆</span><b class="conference-boss-score"></b><div class="conference-boss-quote" hidden></div></div>
      <div><span>你</span><div class="conference-die"><div>${playerDieHtml}</div></div>
      <b class="conference-player-score"></b></div>
      </div>`;
    this.conferenceDie = this.conferenceDuel.querySelector('.conference-die');
    this.conferenceBossQuote = this.conferenceDuel.querySelector('.conference-boss-quote');
    this.stage.append(this.conferenceDuel);
    this.managementLabels = Object.fromEntries(this.game.coworkers.map(c => [c.id,
      el('lead-panel management-npc', '<strong></strong><progress max="100"></progress><small></small>')]));
    this.pocketProp = el('pocket-prop', '<img width="28" height="28" alt="">');
    this.statPops = el('stat-pops');
    this.statChips = new Map();
    this.qHint = el('', 'Q 換一份');
    this.qHint.id = 'qHint';
    this.doorWarn = el('stroke', '❗');
    this.doorWarn.id = 'doorWarn';
    this.doorWarn.style.color = '#ff1744';
    this.doorWarn.style.webkitTextStroke = '6px #fff';

    this.hud = {
      clock: $('clock'), buff: $('buff'), drain: $('drain'),
      stamina: $('m-stamina'), staminaNum: $('staminaNum'), stress: $('m-stress'), stressNum: $('stressNum'),
      rank: $('rankName'), kpi: $('m-kpi'), kpiNum: $('kpiNum'), kpiText: $('kpiText'),
    };
    this.ticketsEl = $('tickets');
    // 工作列的位置和大小：只在尺寸變了 / 捲動時量一次，不要每幀問瀏覽器（每問一次就強迫重排版面）
    this.queueBox = null;
    this.queueScroll = 0;
    const measureQueue = () => { this.queueBox = null; };
    if (window.ResizeObserver) new ResizeObserver(measureQueue).observe(this.ticketsEl);
    addEventListener('resize', measureQueue);
    this.ticketsEl.addEventListener('scroll', () => { this.queueScroll = this.ticketsEl.scrollLeft; }, { passive: true });
    this.comboEl = $('combo'); this.comboText = $('comboText'); this.comboSub = $('comboSub'); this.comboBar = $('comboBar').firstElementChild;
    this.bannerEl = $('banner');
    this.tooMuchEl = $('tooMuch');
    this.redV = $('redV'); this.darkV = $('darkV');
    this.mapEl = $('mapScreen');
    this.overlay = $('overlay'); this.overTitle = $('overTitle'); this.overBody = $('overBody'); this.cardsEl = $('cards');
    this.cwLabels = {};
    for (const c of this.game.coworkers) this.cwLabels[c.id] = el('cwname', `${c.trait ? `${TRAITS[c.trait].icon} ${c.name}・${TRAITS[c.trait].label}` : c.name}<span class="grudge"></span>`);
    // 同事頭上的小圖示：💢 被推開、🤭 想告狀、離座時去哪裡
    this.cwMoods = {};
    for (const c of this.game.coworkers) this.cwMoods[c.id] = el('cwmood stroke', '');
    this.passHint = el('', '');
    this.passHint.id = 'passHint';
    // 第一天邊玩邊教：畫面上方的提示框，一次一則
    this.tutorEl = document.createElement('div');
    this.tutorEl.id = 'tutor';
    $('stage').appendChild(this.tutorEl);
    // 教學提示出現時：遊戲暫停、畫面壓黑，只留提示框和要注意的地方是亮的（SVG 遮罩挖洞）
    this.tutorDim = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.tutorDim.id = 'tutorDim';
    this.tutorDim.innerHTML = '<defs><mask id="tutorMask"><rect width="100%" height="100%" fill="#fff"/><g class="holes"></g></mask></defs>'
      + '<rect width="100%" height="100%" fill="#000" fill-opacity="0.68" mask="url(#tutorMask)"/><g class="rings"></g>';
    $('stage').insertBefore(this.tutorDim, this.tutorEl);
    this.tutorDim.addEventListener('pointerdown', (e) => { e.preventDefault(); this.dismissTutor(); });
    this.tutorEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.target.closest?.('.skip')) { this.skipTutorial(); return; }
      this.dismissTutor();
    });
    this.tutorQueue = [];
    this.tutorOpen = null;   // 目前顯示中的提示 { id, name, text, label }；有值 = 遊戲暫停
    this.tutorT = 0;
    // 多人甩鍋：飛來飛去的工作、落地時機圈
    this.flyers = [];
    this.bounceEl = el('', '<div class="b-ring"></div><div class="b-target"></div><div class="b-text"></div>');
    this.bounceEl.id = 'bounceRing';
    this.bounceRingEl = this.bounceEl.querySelector('.b-ring');
    this.bounceTextEl = this.bounceEl.querySelector('.b-text');
  }

  // 坐在同事位置上的玩家 id → 那個位置的 3D 角色（找不到就從老闆門口飛）
  seatView(playerId) {
    const c = this.game.coworkers.find((k) => k.remote?.id === playerId);
    return c ? this.coworkerViews[c.id] : null;
  }

  seatHead(playerId) {
    const cv = this.seatView(playerId);
    return cv ? this.pHead(cv, 0.3) : this.gp(BOSS_DOOR.x, BOSS_DOOR.y, 2.2);
  }

  jobIcon(job) { return job.mess ? '🔥' : TASK_TYPES[job.type]?.icon ?? '📄'; }

  // 一張工作從 a 飛到 b（拋物線）
  fly(a, b, dur, icon, arc = 1.6, delivery = null) {
    const e = this.el(delivery ? 'flyer assignment' : 'flyer', `<span>${icon}</span>`);
    this.flyers.push({ el: e, a, b, t: 0, dur, arc, delivery });
  }

  updateFlyers(dt) {
    this.flyers = this.flyers.filter((f) => {
      if (f.delivery && (this.game.boss.delivery !== f.delivery || this.game.mode !== 'play')) {
        f.el.remove();
        return false;
      }
      f.t = f.delivery ? f.delivery.elapsed : f.t + dt;
      const k = Math.min(1, f.t / f.dur);
      const v = f.a.clone().lerp(typeof f.b === 'function' ? f.b() : f.b, k);
      v.y += 4 * k * (1 - k) * f.arc;
      this.place(f.el, v, -50, -50);
      f.el.firstChild.style.transform = `rotate(${k * 540}deg) scale(${1 + Math.sin(Math.PI * k) * 0.5})`;
      if (k >= 1) { f.el.remove(); return false; }
      return true;
    });
  }

  // 飛過來的工作：圈圈縮到跟目標一樣大的那一刻按工作鍵 = 彈回去
  drawIncoming() {
    const g = this.game, inc = g.incoming?.[0];
    const show = !!inc && g.mode === 'play';
    this.bounceEl.style.display = show ? 'block' : 'none';
    if (!show) return;
    const f = inc.t / TUNE.bounceWindow;
    const good = Math.abs(f - TUNE.bounceAt) <= TUNE.bounceTol;
    const s = 1 + 2.2 * Math.max(0, (TUNE.bounceAt - f) / TUNE.bounceAt);
    this.bounceRingEl.style.transform = `translate(-50%, -50%) scale(${s})`;
    this.bounceEl.classList.toggle('good', good);
    const key = COARSE.matches ? '「工作」' : '空白鍵';
    this.bounceTextEl.textContent = good ? `現在！按 ${key} 彈回給 ${inc.fromName}` : `${inc.fromName} 甩鍋過來了！圈圈對齊時按 ${key}`;
    this.place(this.bounceEl, this.pHead(this.player, 0.5), -50, -50);
  }

  // 教學提示文字：手機把按鍵說法換成按鈕
  tipText(id, name = '') {
    const touch = COARSE.matches;
    const key = touch ? '「工作」鈕' : 'Enter 或空白鍵';
    const passHow = touch ? '按住「甩鍋」搖桿往外拖到他身上再放開' : '按住 G、滑鼠指向他再放開 G';
    // 同事個性：第一次走到他旁邊時介紹
    const tr = id.startsWith('cw_') && TRAITS[id.slice(3)];
    if (tr) return `${tr.icon} ${name}・${tr.label}：${tr.desc}　要甩給他：${passHow}`;
    return {
      ev_snitch: `🤭 ${name}要去跟老闆告狀了！走到老闆門口你就壓力上升、連擊中斷　趕快衝過去碰到她，就能攔下來`,
      ev_shove: `💢 ${name}占著工作站，按 ${key} 把他推開才能用　被推的人會記仇（怨氣 +${TUNE.shoveGrudge}）`,
      ev_break: `💥 ${name}手上堆太多崩潰了，全部變急件丟回來　崩潰期間不收工作`,
      ev_rookie: `🐣 ${name}把工作做壞了，變成爛攤子飛回你手上　新人收得多，但不可靠`,
      move: touch ? '🕹️ 左半邊拖曳移動，走到頭上有工作單的工作站' : '🕹️ 方向鍵 / WASD 移動，走到頭上有工作單的工作站',
      meter: `⏱ 指針進到綠區按 ${key}，金色 PERFECT 一次算兩下`,
      workGame: `🎯 到對應工作站按 ${key} 開始，再跟著頭頂提示操作`,
      workStandup: `💬 走到站立會議區按 ${key} 召集同事。等大家站好，會議開 5 秒就會自動結算。`,
      workAssign: `📋 看同事頭上的忙碌度。有空的同事做得快。走到選好的同事身邊按 ${key} 指派，等他完成後再回來領取。`,
      workPickup: `✅ ${name} 做完了！到他身邊按 ${key} 領取成果，再到老闆辦公室門口按一下回報。`,
      workDelegate: `🙌 先點選一張尚未開始的普通工作卡，再到同事身邊按 ${key} 委派。同事做完會自動結算 70% 的 KPI，連擊維持原值。`,
      workConference: `🚪 走到老闆辦公室門口按 ${key}，角色會進去開會。老闆提新想法時，就用骰子決定能不能散會。`,
      workDice: `🎲 先看老闆頭上的點數，再按 ${key} 擲骰。點數比老闆大就散會，比他小就延長，平手可以再擲。`,
      done: '✅ 完成！KPI ↑、壓力 ↓　KPI 是錢，下班可以在商店買能力',
      filing: '📁 整理資料要去檔案櫃，等移動的文件對齊虛線再按',
      many: `📚 手上越多份，壓力漲越快；壓力高會一直扣體力　${touch ? '' : 'Q 切換要做的'}`,
      combo: '🔥 連續完成「不同種類」的工作才會累積連擊，同一種做再多也不加；KPI 和減壓都會加倍',
      slack: `💧 到飲水機按住 ${key} 可回體力、降壓力。☕ 在咖啡機按一下 ${key} 可立即減壓。`,
      boss: '❗ 老闆要出來了！摸魚被看到會加壓力',
      phone: '📞 電話響了！走過去接，是很快就能做完的小任務',
      pass: `🙋 工作太多就甩給同事：${touch ? '按住「甩鍋」往外拖，把地上的圈圈拖到同事身上（變金色）再放開' : '按住 G，用滑鼠指向同事（圈圈變金色）再放開 G（Q 選要甩哪份）'}。老闆在看時，沒有甩鍋券就會被抓；甩完要等 5 秒。`,
      mp_pass: `🎯 甩鍋給其他玩家：${touch ? '按住「🎯 甩鍋」往外拖，角色身上會拉出一條拋物線，把地上的圈圈拖到那個人身上（變金色）再放開' : '按住 G，用滑鼠指向那個人（圈圈變金色）再放開 G'}。圈圈裡沒人不會丟出去。老闆在看時甩會被抓，甩完要等 5 秒`,
      mg_documentReport: `📄 製作報告：按住 ${key} 打字推進度，溫度條會跟著上升　太燙就先放開冷卻，過熱當機就失敗`,
      mg_printData: `🖨️ 列印資料：按住 ${key} 份數會一直往上加，數到目標份數的那一刻放開`,
      mg_expense: `🧾 核銷費用：按住 ${key} 金額會往上跳，快到目標時會變慢　剛好跳到目標金額時放開`,
      mg_clearBugs: `🐛 清除 BUG：連按 ${key} 一隻一隻刪掉 BUG　跳出正常程式（STOP）時先停手，誤刪會多出 BUG`,
      mg_reviseAgain: `↻ 再改一版：連按 ${key} 把進度條灌滿，停手就會往回掉　改好之後拿去給老闆`,
      mg_stampFiles: `📑 處理文件：${touch ? '搖桿左右' : '← → 方向鍵'}選分類（人事 / 財務 / 行政），對上文件的分類再按 ${key} 歸檔`,
      shop: `🛒 下班商店：用今天賺的 KPI 買能力或明天的道具　花掉的只扣「餘額」，升職看的「累積 KPI」不會減少，放心買！`,
      reward: '🎰 週五升級：免費挑一個永久升級帶走，不花 KPI　每個都有好處和代價，看清楚再選',
      mp_bounce: `↩ 別人甩過來時，畫面中間會跳出「彈回」按鈕：等圈圈縮到對齊、按鈕變金色的瞬間按下去 = 彈回給他。按歪了會更慘`,
    }[id] ?? '';
  }

  // 一次顯示一則；顯示中遊戲暫停（main3d.js 看 tutorOpen），按 空白鍵 / Enter / 工作鈕 / 點畫面 關掉
  updateTutor(dt) {
    const playing = this.game.mode === 'play' && !this.game.over;
    // 商店 / 週五升級也會出教學（各自只認自己的提示，離開畫面就收掉）
    const screenTip = { shop: 'shop', reward: 'reward' }[this.game.mode];
    if (!playing && !screenTip) { this.tutorQueue.length = 0; this.tutorOpen = null; }
    if (screenTip) {
      this.tutorQueue = this.tutorQueue.filter((t) => t.id === screenTip);
      if (this.tutorOpen && this.tutorOpen.id !== screenTip) this.tutorOpen = null;
    }
    if (!this.tutorOpen && this.tutorQueue.length) {
      const t = this.tutorQueue.shift();
      this.tutorOpen = t;
      this.tutorT = 0;
      this.tutorKey = null; // 新提示：重新挑位置
      const touch = COARSE.matches;
      this.tutorEl.innerHTML = `<small>${t.label}${playing ? '・遊戲暫停' : ''}</small>${t.text}<em>${touch ? '點一下畫面' : '按 空白鍵 / Enter'} 繼續</em><button class="skip" type="button">⏭ 跳過教學</button>`;
      sfx.step();
    }
    const open = !!this.tutorOpen;
    if (open) this.tutorT += dt;
    this.tutorEl.style.opacity = open ? Math.min(1, this.tutorT * 6) : 0;
    this.tutorEl.classList.toggle('open', open);
    this.tutorDim.style.display = open ? 'block' : 'none';
    document.documentElement.classList.toggle('tutor-active', open);
    if (open) this.drawSpotlight(this.tutorTargets(this.tutorOpen));
  }

  // 跳過教學：關掉目前提示、清掉排隊中的、之後都不再出現（記在 localStorage）
  skipTutorial() {
    if (this.game.practiceRank !== null) this.game.skipPracticeTips = true;
    else {
      this.game.noTips = true;
      try { localStorage.setItem('office.skipTips', '1'); } catch {}
    }
    this.tutorQueue.length = 0;
    this.tutorOpen = null;
  }

  // 關掉目前的提示（剛跳出來的 0.35 秒內不收，免得正在按工作鍵就直接被跳過）
  dismissTutor() {
    if (!this.tutorOpen || this.tutorT < 0.35) return false;
    this.tutorOpen = null;
    return true;
  }

  // ---- 壓黑時要亮起來的地方（畫面座標：寬 this.SW、高 768） ----
  // DOM 元素的範圍（換算掉舞台縮放）
  domBox(el) {
    if (!el || el.hidden) return null; // 不看 offsetParent：position: fixed 的元素（G 甩鍋提示）它永遠是 null
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const s = this.stage.getBoundingClientRect();
    const k = s.width / this.SW;
    return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
  }

  // 好幾個 DOM 元素合成一塊（例如所有工作單）
  domUnion(els) {
    const bs = [...els].map((e) => this.domBox(e)).filter(Boolean);
    if (!bs.length) return null;
    const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
    const x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // 地上的圓圈（工作站）：投影中心和半徑
  floorBox(x, y, r) {
    const [cx, cy] = this.project(this.gp(x, y, 0));
    const [ex] = this.project(this.gp(x + r, y, 0));
    const [, ty] = this.project(this.gp(x, y, 2.2)); // 往上包到機器 / 名牌
    const rx = Math.max(40, Math.abs(ex - cx) * 1.25);
    return { x: cx - rx, y: Math.min(ty, cy - rx * 0.6), w: rx * 2, h: cy + rx * 0.6 - Math.min(ty, cy - rx * 0.6) };
  }

  // 角色（腳底到頭頂上一點）
  charBox(v) {
    if (!v?.root.visible) return null;
    const [fx, fy] = this.project(v.root.position.clone());
    const [, hy] = this.project(this.pHead(v, 0.5));
    const h = Math.max(60, fy - hy);
    return { x: fx - h * 0.42, y: hy, w: h * 0.84, h: fy - hy + 12 };
  }

  station(id) { const s = STATIONS[id]; return s ? this.floorBox(s.x, s.y, s.r) : null; }

  coworkerBox(c) {
    const box = this.charBox(this.coworkerViews[c.id]);
    const lab = this.domBox(this.cwLabels[c.id]);
    if (!box || !lab) return box ?? lab;
    const x0 = Math.min(box.x, lab.x), y0 = Math.min(box.y, lab.y);
    return { x: x0, y: y0, w: Math.max(box.x + box.w, lab.x + lab.w) - x0, h: Math.max(box.y + box.h, lab.y + lab.h) - y0 };
  }

  tutorTargets(t) {
    const g = this.game;
    const tickets = () => this.domUnion(this.ticketsEl.children);
    const byId = (id) => document.getElementById(id);
    const meterHud = (id) => this.domBox(byId(id)?.closest('.hm') ?? byId(id));
    const busy = () => Object.keys(STATIONS).filter((id) => g.pendingAt(id) > 0).map((id) => this.station(id));
    const cwByName = () => g.coworkers.filter((c) => c.name === t.name).map((c) => this.coworkerBox(c));
    const workCard = type => this.domBox(this.tickets.get(g.tasks.find(task => !task.mess && task.type === type)?.id)?.e);
    const coworkerPrompts = () => g.coworkers.flatMap(c => [this.coworkerBox(c), this.domBox(this.managementLabels[c.id])]);
    if (t.id.startsWith('cw_')) return g.coworkers.filter((c) => `cw_${c.trait}` === t.id && (!t.name || c.name === t.name)).map((c) => this.coworkerBox(c));
    if (t.id.startsWith('ev_')) return cwByName();
    if (t.id.startsWith('mg_')) return [this.domBox(this.workGames.workGame), this.charBox(this.player)];
    switch (t.id) {
      case 'move': return [this.charBox(this.player), ...busy(), tickets()];
      case 'meter': return [this.domBox(this.meterEl), this.charBox(this.player)];
      case 'workGame': return [this.domBox(this.workGames.workGame), this.charBox(this.player)];
      case 'workStandup': return [workCard('standup'), this.station('meeting')];
      case 'workAssign': return [workCard('assignWork'), ...coworkerPrompts()];
      case 'workPickup': return [workCard('assignWork'), ...cwByName(), this.station('boss')];
      case 'workDelegate': return [tickets(), ...coworkerPrompts()];
      case 'workConference': return [workCard('bossConference'), this.station('boss')];
      case 'workDice': return [this.domBox(this.conferenceSpeech), this.domBox(this.conferenceDuel)];
      case 'done': return [this.domBox(byId('kpiBox')), meterHud('m-stress')];
      case 'filing': return [this.station('cabinet'), tickets()];
      case 'many': return [tickets(), meterHud('m-stress'), meterHud('m-stamina')];
      case 'combo': return [this.domBox(this.comboEl), this.domBox(byId('kpiBox'))];
      case 'slack': return [this.station('cooler'), this.station('coffee'), meterHud('m-stamina')];
      case 'boss': return [this.station('boss'), this.charBox(this.boss), this.domBox(this.doorWarn)];
      case 'phone': return [this.station('phone')];
      case 'shop': return [this.domBox(this.cardsEl.querySelector('.comic-shop-heading strong')), this.domBox(this.cardsEl.querySelector('.shop-shelf'))];
      case 'reward': return [this.domUnion(this.rewardCards ?? [])];
      case 'mp_pass': return [this.domBox(document.getElementById('passFab')), this.domBox(document.getElementById('passKey')),...g.coworkers.filter((c) => c.remote && !c.remote.out).map((c) => this.coworkerBox(c))];
      case 'pass': return [this.domBox(document.getElementById('passFab')), this.domBox(document.getElementById('passKey')),...g.coworkers.filter((c) => !(c.remote?.out)).map((c) => this.coworkerBox(c)), tickets()];
      default: return [this.charBox(this.player)];
    }
  }

  // 提示框放哪：不要蓋到主角和亮起來的地方。依序試：下方中間 → 工作序列下方 → 正中間，
  // 每個高度再試置中 / 靠左 / 靠右；挑重疊最少的（一樣少就照順序，先下方中間）
  placeTutor(avoid) {
    const el = this.tutorEl;
    const w = el.offsetWidth, h = el.offsetHeight;
    const SW = this.SW, M = 16;
    const rows = [H - h - 96, 196, (H - h) / 2 + 40];
    if (this.game.mode !== 'play') rows.unshift(H - h - 12, 12); // 商店 / 升級畫面：貼最下或最上，別蓋到貨架
    const cols = [SW / 2, M + w / 2, SW - M - w / 2];
    const boxes = avoid.filter(Boolean).map((b) => ({ x: b.x - 12, y: b.y - 12, w: b.w + 24, h: b.h + 24 }));
    const overlap = (x, y) => boxes.reduce((s, b) => {
      const ox = Math.min(x + w, b.x + b.w) - Math.max(x, b.x), oy = Math.min(y + h, b.y + b.h) - Math.max(y, b.y);
      return s + (ox > 0 && oy > 0 ? ox * oy : 0);
    }, 0);
    let best = null, i = 0;
    for (const top of rows) for (const cx of cols) {
      const score = overlap(cx - w / 2, top) + i++ * 40; // 同樣不擋時偏好前面的位置
      if (!best || score < best.score) best = { score, top, cx };
    }
    el.style.left = `${best.cx}px`;
    el.style.top = `${best.top}px`;
  }
  // 挖洞 + 黃框
  drawSpotlight(boxes) {
    const pad = 10;
    const list = boxes.filter((b) => b && b.w > 0 && b.h > 0).map((b) => ({ x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 }));
    const key = list.map((b) => `${b.x | 0},${b.y | 0},${b.w | 0},${b.h | 0}`).join(';');
    this.tutorDim.setAttribute('viewBox', `0 0 ${this.SW} ${H}`);
    this.tutorDim.setAttribute('width', this.SW);
    this.tutorDim.setAttribute('height', H);
    if (key === this.tutorKey) return;
    this.tutorKey = key;
    this.placeTutor([...list, this.game.mode === 'play' ? this.charBox(this.player) : null]); // 商店 / 升級畫面不用閃主角
    const rect = (b, extra) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" ${extra}/>`;
    this.tutorDim.querySelector('.holes').innerHTML = list.map((b) => rect(b, 'fill="#000"')).join('');
    this.tutorDim.querySelector('.rings').innerHTML = list.map((b) => rect(b, 'fill="none" stroke="#ffd54f" stroke-width="3" stroke-dasharray="10 6"')).join('');
  }

  // 世界座標 → 畫面座標（高 768，寬 = this.SW，跟著螢幕比例）
  project(v) {
    const p = _projV.copy(v).project(this.camera); // 共用暫存向量，不每次 clone
    return [(p.x + 1) / 2 * this.SW, (1 - p.y) / 2 * H];
  }
  place(el, v, ax = -50, ay = -100, dy = 0) {
    const [x, y] = this.project(v);
    const tf = `translate(${x}px, ${y + dy}px) translate(${ax}%, ${ay}%)`;
    if (el._tf !== tf) { el._tf = tf; el.style.transform = tf; } // 沒動就不寫 style，省瀏覽器 layout
  }
  gp(x, y, h = 0) { return new THREE.Vector3(wx(x), h, wz(y)); }

  // ---------- 非上班畫面：說明 / 地圖 / 拉霸 / 抽卡 / 週五升級 / 送醫院 ----------
  setOverlay(title, lines, top = 230, lineHeight = 40) {
    this.overlay.classList.remove('daily-slot', 'comic-shop', 'comic-reward', 'comic-bill', 'shift-choice');
    this.overlay.style.display = 'block';
    this.mapEl.style.display = 'none';
    this.clearSlotTimers();
    this.bannerLife = 0;
    this.bannerEl.style.opacity = 0;
    this.tooMuchEl.style.opacity = 0;
    this.tooMuchEl.classList.remove('is-overloaded');
    this.cardsEl.innerHTML = '';
    this.cardsEl.className = '';
    this.overTitle.style.marginTop = `${top - 60}px`;
    this.overTitle.textContent = title;
    this.overBody.style.lineHeight = `${lineHeight}px`;
    this.overBody.textContent = lines.join(String.fromCharCode(10));
  }

  hideOverlay() { this.clearSlotTimers(); this.overlay.style.display = 'none'; this.cardsEl.innerHTML = ''; this.mapEl.style.display = 'none'; }

  resetRankPractice() {
    this.tutorQueue.length = 0;
    this.tutorOpen = null;
    this.hitstop = 0;
    this.workGames.reset();
    this.tickets.clear();
    this.ticketsEl.replaceChildren();
    for (const flyer of this.flyers) flyer.el.remove();
    this.flyers.length = 0;
  }

  // 依照遊戲階段換畫面
  showStage() {
    if (this.game.mode !== 'play') this.workGames.reset();
    const mode = this.game.mode;
    this.shownMode = mode;
    this.spectating = false; // 多人被開除：結算收起來觀戰中（toggleLoseOverlay）
    if (mode === 'map') this.showMap();
    else if (mode === 'daySlot') this.showSlot();
    else if (mode === 'shiftChoice') this.showShiftChoice();
    else if (mode === 'bill') this.showBill();
    else if (mode === 'shop') { this.shopMsg = ''; this.showShop(); }
    else if (mode === 'reward') this.showReward();
    else if (mode === 'lose') this.showLose();
    else this.hideOverlay();
  }

  // 坐在同事位置上的玩家：手上幾份、壓力
  remoteStatus(r) {
    const st = this.net?.status[r.id];
    if (r.off && !r.out) return '📴 斷線中，等他連回來';
    if (r.hosp && !r.out) return '🏥 住院中，明天回來';
    if (r.out || !st) return '';
    return `📄 ${st.tasks} 份｜壓力 ${Math.round(st.stress / st.stressMax * 100)}%`;
  }

  // 同事頭上的狀態：怨氣格、手上的工作、崩潰倒數
  coworkerStatus(c) {
    if (c.trip?.kind === 'leave') return '下班回家';
    if (c.out > 0) return `💥 崩潰中 ${Math.ceil(c.out)}s`;
    const grudge = c.grudgeMax === Infinity ? '' : (c.grudge > 0 ? '😠'.repeat(c.grudge) + '·'.repeat(c.grudgeMax - c.grudge) : '');
    const pile = c.pile.length ? `📄${c.pile.length}${c.tr.breakAt ? `/${c.tr.breakAt}` : ''}` : '';
    return [grudge, pile, c.bossJobs ? `📋${c.bossJobs}` : ''].filter(Boolean).join(' ');
  }

  // 週五升級的圖示列（✨ = 大獎拿到、免代價）
  upgradeIcons() {
    const g = this.game;
    if (!g.upgrades.length) return '';
    const free = [...g.freeUpgrades];
    return g.upgrades.map((id) => {
      const k = free.indexOf(id);
      if (k < 0) return UPGRADES[id].icon;
      free.splice(k, 1);
      return `${UPGRADES[id].icon}✨`;
    }).join(' ');
  }

  // 永久加成的圖示列（抽卡 + 升級）
  permaIcons() {
    const g = this.game;
    const all = [g.perma.map((e) => e.icon).join(' '), this.upgradeIcons()].filter(Boolean).join('　');
    return all || '（還沒有）';
  }

  // 職級進度：「組長　累積 KPI 512 / 800」（累積 = 賺到的，花掉不扣）
  rankLine() {
    const g = this.game;
    if (g.practiceRank !== null) return `${g.rankName}　累積 KPI ${g.kpi}`;
    const next = g.nextRank;
    return next ? `${g.rankName}　累積 KPI ${g.kpi} / ${next.kpi}（再 ${next.kpi - g.kpi} 升 ${next.name}）` : `${g.rankName}（最高職級）　累積 KPI ${g.kpi}`;
  }

  // 關卡地圖：獨立的行事曆畫面，以星期排成一條路
  showMap() {
    const g = this.game;
    this.hideOverlay();
    const wk = g.week;
    const results = new Map(g.history.filter((h) => h.week === wk).map((h) => [h.day, h]));
    const days = DAY_NAMES.map((name, i) => {
      const d = i + 1;
      const r = results.get(d);
      const state = d < g.day ? 'done' : d === g.day ? 'now' : 'next';
      const lv = (wk - 1) * 5 + i;
      const df = g.diffAt(lv, d === 5);
      let body;
      if (r?.absent) body = `<div class="p-stamp hosp">🏥 住院</div><div class="p-line">整天在醫院休養</div><div class="p-line">KPI +0</div>`;
      else if (r) body = `${r.hospital ? '<div class="p-stamp sick">🚑 出勤·送醫</div>' : '<div class="p-stamp att">✔ 出勤</div>'}${r.met === false ? '<div class="p-line p-warn">⚠ 業績沒達標</div>' : ''}<div class="p-line">KPI +${r.kpi}${r.quota ? ` / ${r.quota}` : ''}</div><div class="p-line">完成 ${r.done}　連擊 ${r.maxCombo}</div>${r.promotions.length ? `<div class="p-promo">🎊 ${r.promotions.at(-1)}</div>` : ''}`;
      else body = `<div class="p-line">每波 ${df.wave} 份</div><div class="p-line">間隔 ${Math.round(df.interval)} 秒</div>${d === 5 ? '<div class="p-promo">🎰 下班升級拉霸</div>' : ''}`;
      const stamp = body.match(/<div class="p-stamp[^>]*>.*?<\/div>/)?.[0] ?? '';
      body = body.replace(stamp, '');
      return `<div class="page ${state}${r?.absent ? ' absent' : ''}"><div class="p-head">${name}</div><div class="p-date"><div class="p-num">${lv + 1}</div>${stamp}</div>${state === 'now' ? '<div class="p-token">🧑‍💼</div>' : ''}<div class="p-body">${body}</div></div>`;
    }).join('<div class="path"></div>');

    const next = g.nextRank;
    const progress = g.practiceRank !== null ? '職位試玩' : next ? `再 ${next.kpi - g.kpi} KPI 升${next.name}` : '最高職級';
    const byStat = new Map();
    for (const e of g.perma) byStat.set(e.stat, (byStat.get(e.stat) ?? 0) + e.value);
    const cards = [...byStat].map(([stat, value]) => `<div class="pm">${effectText(stat, value)}</div>`);
    const free = [...g.freeUpgrades];
    const ups = g.upgrades.map((id) => {
      const u = UPGRADES[id];
      const k = free.indexOf(id);
      const isFree = k >= 0;
      if (isFree) free.splice(k, 1);
      return `<div class="pm up"><b>${u.icon} ${u.name}${isFree ? ' ✨' : ''}</b><span>✔ ${u.good}${isFree ? '' : `　✘ ${u.bad}`}</span></div>`;
    });
    const perma = [...ups, ...cards].join('');

    // 之前幾週的總結
    const weeks = [];
    for (let w = 1; w < wk; w++) {
      const hs = g.history.filter((h) => h.week === w);
      weeks.push(`第 ${w} 週 KPI +${hs.reduce((s, h) => s + h.kpi, 0)}`);
    }

    this.mapEl.innerHTML = `
      <div class="mp-top"><div class="mp-title">第 ${wk} 週 行事曆</div><div class="mp-sub">${weeks.length ? weeks.join('　') : '新人報到第一週'}</div></div>
      <div class="mp-week">${days}</div>
      <div class="mp-bottom">
        <div class="mp-box mp-rank">
          <div class="mp-h"><img alt="" src="assets/ui/calendar/icon-id-card.svg">職級 <b>${g.rankName}</b><span class="mp-value">${progress}</span></div>
          ${g.strikes ? `<div class="mp-warning">本週警告 ${g.strikes}/${TUNE.strikesMax}</div>` : ''}
        </div>
        <div class="mp-box mp-perma">
          <div class="mp-h"><img alt="" src="assets/ui/calendar/icon-sparkles.svg">永久加成${perma ? '' : '<span class="mp-value">尚無</span>'}</div>
          ${perma ? `<div class="pm-list">${perma}</div>` : ''}
        </div>
      </div>
      <button type="button" class="mp-go"><span class="ui-direction" aria-hidden="true">▶</span> 開始 ${g.dayName} 的工作<small>${g.quota ? `今日目標 KPI ${g.quota}　` : ''}${g.today.length ? `道具 ${g.today.map((e) => e.icon).join('')} 生效　` : ''}空白鍵　先拉霸抽今天的好運</small></button>`;
    // Native button keyboard activation must not also trigger the global Space handler.
    this.mapEl.querySelector('.mp-go').addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    });
    this.mapEl.querySelector('.mp-go').addEventListener('click', () => this.onSpace?.());
    this.mapEl.style.display = 'block';
  }

  // ---------- 上班前拉霸（kayo） ----------
  // 三個輪子依序停下；動畫中再按一次空白鍵可以直接看結果（skipSlot）
  showSlot() {
    const g = this.game;
    const slot = g.slot;
    this.clearSlotTimers();
    this.slotDone = false;
    this.setOverlay(`🎰 ${g.dayName}上班前，拉一把`, ['轉動中…'], 200);
    this.overlay.classList.add('daily-slot');
    this.overTitle.textContent = `${g.dayName} · 上班好運`;
    this.overBody.textContent = '抽取中…　空白鍵跳過';
    if (!slot) return;
    const box = document.createElement('div');
    box.className = 'slot';
    const keys = Object.keys(SLOT_SYMBOLS);
    this.slotReels = slot.reels.map(() => {
      const r = document.createElement('div');
      r.className = 'reel spin';
      setDailyReel(r, keys[0]);
      box.appendChild(r);
      return r;
    });
    box.addEventListener('pointerup', e => e.stopPropagation());
    box.addEventListener('click', () => { if (!this.slotDone) this.onSpace?.(); });
    this.cardsEl.appendChild(box);
    let k = 0;
    this.slotTimers.push(setInterval(() => {
      k++;
      this.slotReels.forEach((r, i) => { if (r.classList.contains('spin')) setDailyReel(r, keys[(k + i * 2) % keys.length]); });
    }, 70));
    slot.reels.forEach((id, i) => this.slotTimers.push(setTimeout(() => this.stopReel(i), 700 + i * 450)));
    this.slotTimers.push(setTimeout(() => this.finishSlot(), 700 + 2 * 450 + 150));
  }

  stopReel(i) {
    const r = this.slotReels[i];
    if (!r.classList.contains('spin')) return;
    r.classList.remove('spin');
    r.classList.add('stop');
    setDailyReel(r, this.game.slot.reels[i]);
    sfx.step();
  }

  clearSlotTimers() {
    for (const t of this.slotTimers ?? []) { clearTimeout(t); clearInterval(t); }
    this.slotTimers = [];
  }

  skipSlot() { this.finishSlot(); }

  finishSlot() {
    if (this.slotDone || !this.slotReels) return;
    const slot = this.game.slot;
    this.clearSlotTimers();
    this.slotReels.forEach((_, i) => this.stopReel(i));
    this.slotDone = true;
    if (slot.jackpot) {
      this.slotReels.forEach((r) => r.classList.add('jackpot'));
      sfx.win();
    } else sfx.combo();
    this.overTitle.textContent = slot.jackpot ? `${this.game.dayName} · 好運大獎` : `${this.game.dayName} · 上班好運`;
    renderDailyRewards(this);
  }

  // HUD 上顯示今天拉到的 buff
  slotSummary() {
    const g = this.game;
    const b = g.buff;
    if (!g.slot || !g.started) return ''; // 轉動中不劇透
    const parts = [];
    if (b.speed) parts.push(`👟+${Math.round(b.speed * 100)}%`);
    if (b.stress) parts.push(`🧘上限${g.stressMax}`);
    if (b.stamina) parts.push(`🔋+${b.stamina}`);
    if (b.pass) parts.push(`🎫×${b.pass}`);
    return parts.length ? `今日 ${parts.join(' ')}` : '';
  }

  // ---------- 多人 ----------
  // main3d.js 設定 this.net（Net）和 this.netWaiting（已按準備、等其他人）
  netLines() {
    const n = this.net;
    if (n.error) return [`⚠️ ${n.error}`];
    const names = n.players.map((p) => `${p.id === n.id ? '⭐' : ''}${p.bot ? '🤖' : ''}${p.name}${p.out ? '💀' : p.ready ? '✅' : ''}`).join('、');
    const lines = [`🌐 房間「${n.room}」${n.players.length}/4 人：${names || '連線中…'}　（甩鍋給坐在同事位置上的玩家）`];
    if (!n.started) lines.push('🤖 按 B 加入 AI 玩家（簡單）、N 移除');
    return lines;
  }

  // 拉完霸、要上班時的最後一行
  netReadyLine() {
    const n = this.net;
    const alive = n.alive.length, ready = n.alive.filter((p) => p.ready).length;
    return this.netWaiting ? `⏳ 等其他人準備好（${ready}/${alive}），大家一起上班` : `按 空白鍵 準備上班（${ready}/${alive} 人已準備）`;
  }

  // 排名：自己 + 其他玩家的累計 KPI
  // 年度甩鍋王：整輪甩出去最多份的人（彈回去也算甩）
  passKingLine() {
    const n = this.net, g = this.game;
    const rows = [{ name: n.me?.name ?? '我', pass: g.passTotal, bounce: g.bounceTotal, me: true },
      ...n.others.map((p) => ({ name: p.name, pass: n.status[p.id]?.passTotal ?? 0, bounce: n.status[p.id]?.bounceTotal ?? 0 }))];
    const top = Math.max(...rows.map((r) => r.pass));
    if (top <= 0) return '👑 年度甩鍋王：還沒有人甩鍋';
    const kings = rows.filter((r) => r.pass === top);
    const who = kings.map((r) => `${r.me ? '⭐' : ''}${r.name}`).join('、');
    const bounce = kings.reduce((m, r) => Math.max(m, r.bounce), 0);
    return `👑 年度甩鍋王：${who}（甩了 ${top} 份${bounce ? `，彈回 ${bounce} 次` : ''}）${kings.some((r) => r.me) ? '　就是你！' : ''}`;
  }

  netRankLine() {
    const n = this.net, g = this.game;
    const rows = [{ name: n.me?.name ?? '我', kpi: g.kpi, out: g.mode === 'lose', me: true },
      ...n.others.map((p) => ({ name: p.name, kpi: n.status[p.id]?.kpi ?? 0, out: p.out }))];
    rows.sort((a, b) => b.kpi - a.kpi);
    return '🏆 ' + rows.map((r, i) => `${i + 1}. ${r.me ? '⭐' : ''}${r.name}${r.out ? '💀' : ''} KPI ${r.kpi}`).join('　');
  }

  // 房間有變動（有人加入 / 準備 / 出局）時重畫目前的畫面
  updateNet() {
    const g = this.game;
    if (g.mode === 'bill') this.updateOfficeReport();
    if (g.mode === 'daySlot' && this.slotDone) updateDailyAction(this);
  }

  setLastLine(text) {
    const lines = this.overBody.textContent.split(String.fromCharCode(10));
    lines[lines.length - 1] = text;
    this.overBody.textContent = lines.join(String.fromCharCode(10));
  }

  // 右上角：其他玩家的狀態
  updateNetPanel() {
    const n = this.net;
    if (!this.netPanel) {
      this.netPanel = document.createElement('div');
      this.netPanel.id = 'netPanel';
      // ＋AI / －AI 只在房間視窗（menu.js）裡按；鍵盤 B / N 仍由 main3d.js 處理（伺服器開始後會忽略）
      this.netRows = document.createElement('div');
      this.netPanel.append(this.netRows);
      this.overlay.parentElement.insertBefore(this.netPanel, this.overlay);
    }
    // 名字、狀態都是別人送來的：字串先跳脫、數字先轉成數字，才放進 innerHTML
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const rows = n.others.map((p) => {
      const st = n.status[p.id];
      const name = esc(p.name);
      if (p.out) return `<div class="np out">💀 ${name}　出局</div>`;
      if (p.offline) return `<div class="np out">📴 ${name}　斷線中（等他連回來）</div>`;
      if (st?.mode === 'hospital') return `<div class="np out">🏥 ${name}　住院中（明天回來）</div>`;
      const icon = p.bot ? '🤖' : '🎮';
      if (!st) return `<div class="np">${icon} ${name}　…</div>`;
      const pct = Math.round(num(st.stress) / (num(st.stressMax) || 1) * 100);
      return `<div class="np${pct >= 75 ? ' hot' : ''}">${icon} ${name}　📄${num(st.tasks)}　壓力 ${pct}%　KPI ${num(st.kpi)}</div>`;
    });
    if (n.error) rows.unshift(`<div class="np out">⚠️ ${esc(n.error)}</div>`);
    const html = rows.join('');
    if (html !== this.netPanelHtml) { this.netRows.innerHTML = html; this.netPanelHtml = html; }
    // 玩家名單只在上班中顯示（週曆、結算畫面不蓋住日曆卡片）
    this.netRows.style.display = this.game.mode === 'play' || this.game.mode === 'hospital' || this.spectating ? '' : 'none';
  }

  // 下班：結算 + 業績考核 + 商店（用 KPI 買）
  showShop() {
    const g = this.game, v = g.verdict;
    const notices = [];
    if (g.skipTomorrow) notices.push(`${g.tomorrowName}住院 · ${g.backDay.name}回來上班`);
    else if (g.hospitalDay) notices.push('明天出院');
    if (v?.quota && !v.met) notices.push(v.excused ? '業績未達標 · 送醫不記警告' : `業績未達標 · 警告 ${v.strikes}/${TUNE.strikesMax}`);
    if (g.promotions.length) notices.push(`升職至${g.promotions.at(-1)}`);
    this.setOverlay('', [], 60);
    this.overlay.classList.add('comic-shop');

    const heading = document.createElement('header');
    heading.className = 'comic-shop-heading';
    heading.innerHTML = `<h2>下班商店</h2><span></span><strong>餘額 ${g.wallet} KPI</strong>`;
    heading.querySelector('span').textContent = notices.join('　');
    const shelf = document.createElement('div');
    shelf.className = 'shop-shelf';
    this.cardsEl.append(heading, shelf);
    g.offer.forEach((o, i) => {
      const e = g.cardEffect(o);
      const t = CARD_TIERS[o.tier];
      const price = g.priceOf(o);
      const c = document.createElement('button');
      c.type = 'button';
      const pocket = o.kind === 'pocket';
      const full = pocket && !!g.nextPocket;
      const disabled = o.sold || full || g.wallet < price;
      c.className = `card${o.sold || full ? ' sold' : g.wallet < price ? ' poor' : ''}`;
      const duration = pocket ? '明日口袋 · 二選一' : o.kind === 'item' ? '明天限定' : '永久';
      const badge = o.tier > 0 ? `${duration} · ${t.name}` : duration;
      c.innerHTML = `<span class="key">${i + 1}</span><span class="tier${pocket ? ' pocket-tier' : ''}">${badge}</span>`
        + `<span class="shop-product"><img src="assets/ui/shop/${o.id}.svg" width="48" height="48" alt=""><span class="name">${e.name}</span></span>`
        + `<span class="good">${pocket ? e.description : effectText(e.stat, e.value)}</span>`
        + `<span class="price">${o.sold ? '已購買' : full ? '口袋已滿' : `${price} KPI${g.wallet < price ? ' · 不足' : ''}`}</span>`;
      c.disabled = disabled;
      c.addEventListener('keydown', e => {
        if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
      });
      c.addEventListener('click', () => this.onChoose?.(i));
      shelf.appendChild(c);
    });
    const bar = document.createElement('div');
    bar.className = 'shop-bar';
    bar.innerHTML = `<button class="reroll"${g.wallet < TUNE.shopReroll ? ' disabled' : ''}>重新進貨 · ${TUNE.shopReroll} KPI <small>0</small></button>`
      + '<span class="shop-feedback" role="status"></span>'
      + `<button class="leave">${g.rewardNext ? '升級拉霸' : g.skipTomorrow ? '去住院' : '下班回家'} <small>空白鍵</small></button>`;
    bar.querySelector('.shop-feedback').textContent = this.shopMsg || '';
    bar.querySelector('.reroll').addEventListener('click', () => this.onReroll?.());
    bar.querySelector('.leave').addEventListener('click', () => this.onSpace?.());
    bar.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    });
    this.cardsEl.appendChild(bar);
    this.overlay.appendChild(this.cardsEl);
  }

  // ---------- 今日帳單：四項數字一列一列滾出來（像拉霸輪停下），好懂最重要 ----------
  billRows() {
    const g = this.game;
    return [
      { icon: '✅', label: '完成工作', value: g.doneCount, unit: '份' },
      { icon: '💰', label: '今日 KPI', value: g.kpiDay, unit: '' },
      { icon: '🔥', label: '最高連擊', value: g.maxCombo, unit: '' },
      { icon: '😵', label: '剩餘壓力', value: Math.round(g.stress / g.stressMax * 100), unit: '%' },
    ];
  }

  showShiftChoice() {
    // 清掉本班已播出的短暫回饋，再顯示打卡單；加班首幀仍可播新的事件。
    for (const f of this.floats) f.e.remove();
    this.floats.length = 0;
    for (const who of [this.player, this.boss, ...Object.values(this.coworkerViews)]) {
      who.bubble?.remove();
      who.bubble = null;
    }
    this.statPops.replaceChildren();
    this.statChips.clear();
    for (const flyer of this.flyers) flyer.el.remove();
    this.flyers.length = 0;
    sfx.bell();
    this.setOverlay('', []);
    this.overlay.classList.add('shift-choice');
    const panel = document.createElement('section');
    panel.className = 'shift-slip';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'shift-title');
    panel.innerHTML = '<header>出勤打卡單 <time>18:00</time></header>'
      + '<h2 id="shift-title">今天要加班嗎？</h2>'
      + '<p>留下 ' + TUNE.overtimeSeconds + ' 秒，每完成一份任務</p>'
      + '<strong>KPI ×' + TUNE.overtimeKpi + '</strong>'
      + '<footer><button>直接下班 <kbd>1</kbd></button><button>繼續加班 <kbd>2</kbd></button></footer>';
    panel.querySelectorAll('button').forEach((btn, i) => {
      btn.onclick = () => this.game.chooseShift(i === 1);
    });
    this.cardsEl.append(panel);
    this.overlay.appendChild(this.cardsEl);
  }

  updateOfficeReport() {
    const list = this.cardsEl.querySelector('.office-standings');
    if (!list) return;
    const g = this.game, net = this.net;
    const rows = [{ name: net?.me?.name || '我', score: net ? g.kpiDay : g.doneCount, me: true }];
    if (net) {
      for (const p of net.others) {
        const s = net.status[p.id];
        const settled = s?.settledWeek === g.week && s.settledDay === g.day;
        const today = s?.week === g.week && s.day === g.dayName;
        const score = settled ? s.settledKpi : today ? s.kpiDay : null;
        const status = p.offline ? '離線' : today && !settled && ['play', 'hospital', 'shiftChoice'].includes(s.mode) ? '上班中' : '';
        rows.push({ name: p.name, score: Number.isFinite(score) ? score : null, status });
      }
    } else {
      for (const c of g.coworkers) rows.push({ name: c.name, score: c.doneToday });
    }
    rows.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
    let place = 0;
    list.replaceChildren(...rows.map((r, i) => {
      if (!i || r.score !== rows[i - 1].score) place = i + 1;
      const row = document.createElement('li');
      if (r.me) row.className = 'is-me';
      const rank = document.createElement('span'), name = document.createElement('span'), value = document.createElement('strong');
      rank.textContent = r.score === null ? '—' : String(place);
      name.textContent = r.name + (r.me && net ? '（我）' : '') + (r.status ? ` · ${r.status}` : '');
      value.textContent = r.score === null ? '待同步' : r.score + (net ? ' KPI' : ' 件');
      row.append(rank, name, value);
      return row;
    }));
  }

  showBill() {
    const g = this.game;
    this.setOverlay(g.hospitalDay ? '🏥 今日帳單（住院中）' : `📋 ${g.dayName}　今日帳單`, [], 90);
    this.overlay.classList.add('comic-bill');
    const rows = this.billRows();
    const panel = document.createElement('div');
    panel.className = 'bill';
    const stats = document.createElement('div');
    stats.className = 'bill-stats';
    panel.append(stats);
    const els = rows.map((r) => {
      const row = document.createElement('div');
      row.className = 'bill-row';
      row.innerHTML = `<span class="bill-icon">${r.icon}</span><span class="bill-label">${r.label}</span><span class="bill-num">0</span><span class="bill-unit">${r.unit}</span>`;
      stats.append(row);
      return row;
    });
    const report = document.createElement('section');
    report.className = 'office-report';
    report.innerHTML = '<h2>今日辦公室戰報</h2><h3></h3><ol class="office-standings"></ol><p></p>';
    report.querySelector('h3').textContent = this.net ? '同房玩家 · 今日 KPI' : '同事排名 · 完成件數';
    const score = this.net ? g.kpiDay : g.doneCount;
    const best = g.previousBest;
    const unit = this.net ? ' KPI' : ' 件';
    const note = best === null ? '首次紀錄' : score > best ? `刷新紀錄 ＋${score - best}${unit}` : score === best ? '追平紀錄' : `距紀錄 ${best - score}${unit}`;
    report.querySelector('p').textContent = `${RANKS[g.shiftRank].name}個人最佳　${Math.max(score, best ?? score)}${unit}（${note}）`;
    panel.append(report);
    const btn = document.createElement('button');
    btn.className = 'bill-next';
    btn.innerHTML = '前往下班商店<small>空白鍵</small>';
    btn.style.visibility = 'hidden';
    btn.addEventListener('click', () => this.onSpace?.());
    panel.append(btn);
    this.cardsEl.className = '';
    this.cardsEl.append(panel);
    this.overlay.appendChild(this.cardsEl);
    this.updateOfficeReport();

    this.billDone = false;
    this.billSettle = els.map(() => null);
    const settle = (i) => {
      const num = els[i].querySelector('.bill-num');
      num.textContent = rows[i].value;
      els[i].classList.add('show', 'done');
      this.billSettle[i] = true;
      sfx.ding(i);
      if (this.billSettle.every(Boolean)) { this.billDone = true; btn.style.visibility = 'visible'; }
    };
    this.billFinish = () => els.forEach((_, i) => { if (!this.billSettle[i]) settle(i); });
    // 每一列：先淡入、數字亂跳 0.7 秒、停下來「叮」
    els.forEach((row, i) => {
      const t0 = 350 + i * 1000;
      this.slotTimers.push(setTimeout(() => {
        if (this.billSettle[i]) return;
        row.classList.add('show');
        const num = row.querySelector('.bill-num');
        const max = Math.max(9, String(rows[i].value).length * 10);
        const iv = setInterval(() => { num.textContent = Math.floor(Math.random() * max); sfx.tick(); }, 55);
        this.slotTimers.push(iv);
        this.slotTimers.push(setTimeout(() => { clearInterval(iv); if (!this.billSettle[i]) settle(i); }, 700));
      }, t0));
    });
  }

  skipBill() { this.billFinish?.(); }

  // ---------- 週五下班升級拉霸（kayo）：三張卡片就是三個輪子，停下後挑一個 ----------
  showReward() {
    const g = this.game;
    preloadUpgradeIcons();
    this.setOverlay('週五升級', ['轉動中…'], 120);
    this.overlay.classList.add('comic-reward');
    this.rewardDone = false;
    const ids = Object.keys(UPGRADES);
    this.rewardCards = g.upgradeOffer.map((id, i) => {
      const c = document.createElement('div');
      c.className = 'card spin';
      c.innerHTML = `<div class="key">${i + 1}</div><div class="icon">${upgradeIconHtml(ids[i])}</div><div class="name"></div>`
        + '<div class="good"></div><div class="bad"></div><div class="choose-upgrade">轉動中…</div>';
      c.setAttribute('role', 'button');
      c.setAttribute('aria-disabled', 'true');
      c.tabIndex = 0;
      c.addEventListener('keydown', e => {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); c.click(); }
      });
      c.addEventListener('click', () => this.onChoose?.(i));
      this.cardsEl.appendChild(c);
      return c;
    });
    let k = 0;
    this.slotTimers.push(setInterval(() => {
      k++;
      this.rewardCards.forEach((c, i) => {
        if (c.classList.contains('spin')) c.querySelector('.icon').innerHTML = upgradeIconHtml(ids[(k + i * 3) % ids.length]);
      });
    }, 70));
    g.upgradeOffer.forEach((_, i) => this.slotTimers.push(setTimeout(() => this.stopRewardReel(i), 800 + i * 500)));
    this.slotTimers.push(setTimeout(() => this.finishReward(), 800 + 2 * 500 + 150));
  }

  stopRewardReel(i) {
    const c = this.rewardCards[i];
    if (!c.classList.contains('spin')) return;
    const g = this.game;
    const u = UPGRADES[g.upgradeOffer[i]];
    c.classList.remove('spin');
    c.classList.add('stop');
    c.querySelector('.icon').innerHTML = upgradeIconHtml(g.upgradeOffer[i]);
    c.querySelector('.name').textContent = u.name;
    c.querySelector('.good').textContent = `✔ ${u.good}`;
    c.querySelector('.bad').textContent = g.offerJackpot ? '🎉 大獎：免代價！' : `✘ ${u.bad}`;
    if (g.offerJackpot) c.querySelector('.bad').classList.add('free');
    sfx.step();
  }

  skipReward() { this.finishReward(); }

  finishReward() {
    if (this.rewardDone || !this.rewardCards) return;
    const g = this.game;
    this.clearSlotTimers();
    this.rewardCards.forEach((_, i) => this.stopRewardReel(i));
    this.rewardDone = true;
    this.rewardCards.forEach(c => {
      c.setAttribute('aria-disabled', 'false');
      c.querySelector('.choose-upgrade').textContent = '選擇此升級';
    });
    if (g.offerJackpot) {
      this.rewardCards.forEach((c) => c.classList.add('jackpot'));
      this.overTitle.textContent = '大獎！';
      this.overBody.textContent = `三個${UPGRADES[g.offerJackpot].name}，免代價帶走`;
      sfx.win();
    } else {
      this.overBody.textContent = '挑一個永久帶走';
      sfx.combo();
    }
  }

  // 單人重新開始；多人被開除後繼續觀戰。
  showLose() {
    const fired = this.game.over === 'fired';
    this.setOverlay('', []);
    const notice = document.createElement('dialog');
    notice.className = 'loss-notice';
    notice.setAttribute('aria-labelledby', 'loss-title');
    notice.setAttribute('aria-describedby', 'loss-reason');
    notice.innerHTML = `
      <img class="loss-art" src="./assets/ui/comic/loss-${fired ? 'fired' : 'hospital'}.jpg" alt="">
      <div class="loss-copy">
        <p id="loss-reason">${fired ? '業績未達標' : '體力耗盡'}</p>
        <h2 id="loss-title">${fired ? '被開除了' : '住院休養'}</h2>
        <button type="button">${this.net ? '繼續觀戰' : '從第一週重來'}</button>
      </div>`;
    const action = notice.querySelector('button');
    // 觸控版已將點畫面綁到空白鍵，按鈕只走原生 click。
    action.addEventListener('pointerup', (e) => e.stopPropagation());
    // 保留按鈕的原生 click，避免全頁防雙點縮放取消第二次觸控。
    action.addEventListener('touchend', (e) => e.stopPropagation());
    action.addEventListener('click', () => this.onSpace?.());
    notice.addEventListener('cancel', (e) => e.preventDefault());
    this.cardsEl.append(notice);
    notice.showModal();
  }

  // 多人被開除：結算畫面可以收起來，繼續看大家上班（空白鍵 / 點畫面 / 點上方橫條 切換）
  toggleLoseOverlay() {
    if (!this.net || this.game.mode !== 'lose') return;
    this.spectating = !this.spectating;
    if (this.spectating) this.hideOverlay();
    else this.showLose();
  }

  // 觀戰橫條：多人住院中（明天回來上班），或被開除後把結算收起來時，顯示在畫面上方
  updateSpectate() {
    const g = this.game;
    const hosp = g.mode === 'hospital';
    const show = hosp || (g.mode === 'lose' && this.spectating);
    if (!this.spectateEl) {
      if (!show) return;
      const e = document.createElement('div');
      e.id = 'spectate';
      e.style.cssText = 'position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:6;padding:8px 22px;border-radius:12px;'
        + 'background:rgba(20,24,40,.9);border:2px solid #4fc3f7;color:#fff;font-size:22px;text-align:center;white-space:nowrap;display:none';
      // 被開除時點橫條 = 打開結算；擋住冒泡，不要再被當成「點畫面」多切一次
      e.addEventListener('pointerup', (ev) => { if (this.game.mode !== 'lose') return; ev.stopPropagation(); this.toggleLoseOverlay(); });
      document.getElementById('stage').appendChild(e);
      this.spectateEl = e;
    }
    const e = this.spectateEl;
    e.style.display = show ? 'block' : 'none';
    if (!show) return;
    e.style.pointerEvents = hosp ? 'none' : 'auto';
    e.style.cursor = hosp ? '' : 'pointer';
    let text;
    if (hosp) {
      const left = Math.max(0, 540 - Math.floor(g.minutes)); // 遊戲裡離 18:00 還有幾分鐘
      const sec = Math.max(0, Math.ceil(TUNE.daySeconds - g.time));
      text = `🏥 住院中，明天回來上班｜觀戰中　${g.dayName} ${g.clock()}　離下班 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}（約 ${sec} 秒）`;
    } else text = '📦 你被開除了｜觀戰中　（點這裡 / 空白鍵 看結算）';
    if (e.textContent !== text) e.textContent = text;
  }

  // 遊戲座標（x, y；h = 離地高度，3D 單位）→ 螢幕座標（client 像素）。甩鍋瞄準線用
  screenOf(x, y, h = 0) {
    const v = new THREE.Vector3(wx(x), h, wz(y)).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }
  // 螢幕座標 → 地板上的遊戲座標（射線打不到地板回傳 null）
  groundAt(cx, cy) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return hit ? { x: hit.x * S + W / 2, y: hit.z * S + H / 2 } : null;
  }

  // 工作站 → 角色動作（其他玩家用；跟自己角色的對照一樣）
  workAnim(w) { return w === 'pet' ? 'pet' : w === 'cooler' || w === 'coffee' ? 'drink' : w === 'phone' ? 'phone' : w === 'pc' ? 'typing' : w ? 'stand' : null; }

  // 坐在這個位子的玩家正在上班：角色照他送來的位置走（往前推一點再平滑追上，太遠直接瞬移）
  // 沒在上班 / 住院 / 出局 / 超過 1 秒沒收到位置 → 回座位（回傳 null）。座位本身（甩鍋目標、光圈、名牌）不動
  remoteLive(c, dt) {
    const v = this.coworkerViews[c.id], r = c.remote;
    const s = r && !r.out && !r.hosp ? this.net?.pos?.[r.id] : null;
    const age = s ? (performance.now() - s.at) / 1000 : Infinity;
    if (!s || age > 1) { v.live = null; return null; }
    const lead = s.m ? Math.min(age, 0.15) : 0;
    const tx = s.x + s.vx * lead, ty = s.y + s.vy * lead;
    if (!v.live || Math.hypot(tx - v.live.x, ty - v.live.y) > 250) v.live = { x: tx, y: ty };
    else {
      const k = 1 - Math.exp(-dt * 14);
      v.live.x += (tx - v.live.x) * k;
      v.live.y += (ty - v.live.y) * k;
    }
    return { x: v.live.x, y: v.live.y, m: s.m, w: s.w };
  }

  // ---------- 演出 ----------
  floatAt(v, text, color, dy = 0) {
    const e = this.el('float', text);
    e.style.color = hex(color);
    this.floats.push({ e, v: v.clone(), dy, life: 1.2 });
  }
  floatScreen(x, y, text, color) {
    const e = this.el('float', text);
    e.style.color = hex(color);
    this.floats.push({ e, sx: x, sy: y, dy: 0, life: 1.2 });
  }
  pHead(c, extra = 0) { return c.root.position.clone().add(new THREE.Vector3(0, c.height + extra, 0)); }

  showStatChange({ stat, amount, continuous }) {
    const sign = amount > 0 ? '+' : '−';
    const key = `${stat}${sign}${continuous ? 'hold' : 'hit'}`;
    let chip = this.statChips.get(key);
    if (!chip) {
      const el = document.createElement('span');
      const name = stat === 'stamina' ? '體力' : '壓力';
      el.innerHTML = `<img src="assets/ui/comic/icon-${stat}.svg" alt="${name}"><b></b>`;
      this.statPops.appendChild(el);
      chip = { el, number: el.lastElementChild, total: 0, last: -Infinity };
      this.statChips.set(key, chip);
    }
    // 持續恢復時，在同一顆圖示上累加數字。
    const now = this.game.time;
    if (!continuous || now - chip.last > 0.1) chip.total = 0;
    chip.total += amount;
    chip.last = now;
    chip.life = 1.1;
    const rounded = Number(Math.abs(chip.total).toFixed(1));
    const label = sign + (rounded || '');
    if (chip.number.textContent !== label) chip.number.textContent = label;
  }

  drawStatChanges(dt, head) {
    for (const [key, chip] of this.statChips) {
      chip.life -= dt;
      if (chip.life <= 0 || this.game.mode !== 'play' || this.game.over) {
        chip.el.remove();
        this.statChips.delete(key);
      } else {
        chip.el.style.opacity = Math.min(1, chip.life * 4);
      }
    }
    if (!this.statChips.size) return;
    const left = this.project(head)[0] > this.SW / 2;
    this.statPops.style.marginLeft = left ? '-24px' : '24px';
    this.place(this.statPops, head, left ? -100 : 0, -50);
  }

  say(who, text, color, textColor) {
    const c = who === 'boss' ? this.boss : who === 'player' ? this.player : this.coworkerViews[who];
    if (!c) return;
    if (c.bubble) c.bubble.remove();
    const b = this.el('bubble', '');
    b.textContent = text;
    b.style.setProperty('--bg', hex(color));
    b.style.setProperty('--fg', hex(textColor));
    c.bubble = b;
    c.bubbleLife = 2.2;
  }

  burst(v, color, n = 12, speed = 6) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.particleGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
      m.position.copy(v);
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      m.userData = { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 3 + Math.random() * 4, life: 0.7 + Math.random() * 0.5, spin: (Math.random() - 0.5) * 20 };
      m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.scene.add(m);
      this.particles.push(m);
    }
  }

  showBanner(text, color = 0xffc52f, life = 1.6, detail = '') {
    sfx.voice('announcer', text); // 有旁白的橫幅才會出聲（升職由主角自己喊）
    this.bannerEl.classList.remove('promotion');
    this.bannerEl.style.setProperty('--banner-accent', hex(color));
    const title = document.createElement('strong');
    title.className = 'banner-title';
    title.textContent = text;
    title.dataset.text = text;
    this.bannerEl.replaceChildren(title);
    if (detail) {
      const caption = document.createElement('span');
      caption.className = 'banner-caption';
      caption.textContent = detail;
      this.bannerEl.append(caption);
    }
    this.bannerLife = life;
  }

  showPromotion(rank) {
    const art = PROMOTION_ART[rank];
    if (!art) return this.showBanner('升職！' + rank);
    const image = document.createElement('img');
    image.alt = '升職！' + rank;
    image.src = promotionSrc(art);
    this.bannerEl.classList.add('promotion');
    this.bannerEl.replaceChildren(image);
    this.bannerLife = 2.8;
  }

  play(events) {
    const g = this.game;
    const P = this.player;
    for (const e of events) {
      switch (e.type) {
        case 'hit': {
          this.workGames.noteHit(e);
          const s = STATIONS[e.station];
          P.squashT = e.grade === 'miss' ? 0 : 0.12;
          if (e.grade === 'miss') this.setExpr(P, 'panic', 0.5);
          if (e.grade === 'perfect') {
            sfx.perfect();
            if (!e.minigame) this.floatAt(this.pHead(P, 0.9), 'PERFECT!', 0xffd54f);
            this.burst(this.pHead(P, 0.2), 0xffd54f, 8, 4);
            this.hitstop = 0.05;
          } else if (e.grade === 'good') {
            sfx.good();
            this.burst(this.pHead(P, 0.2), s.color, 4, 3);
          } else {
            sfx.miss();
            if (!e.minigame) this.floatAt(this.pHead(P, 0.9), 'MISS', 0xef5350);
            this.shake = Math.max(this.shake, 0.1);
          }
          break;
        }
        case 'taskDone':
          if (isLeadWork(e.task) || isManagementCard(e.task) || e.delegated) {
            const ticket = this.tickets.get(e.task.id);
            if (ticket?.delivery) ticket.delivery.textContent = '已完成';
          }
          if (!e.delegated) {
            P.jumpT = JUMP_T;
            this.setExpr(P, 'happy', 1.0);
          }
          sfx.done(e.mult);
          if (Math.random() < 0.35) sfx.voice('player', 'done', 0.15); // 每次都喊太吵
          this.burst(this.pHead(P, -1), 0xffffff, 16, 7);
          this.hitstop = 0.08;
          this.floatAt(this.pHead(P, 1.4), `+${e.kpi} KPI${e.mult > 1 ? ` (×${e.mult})` : ''}`, 0x9ccc65);
          if (e.combo >= 2) this.comboPop = 0.25;
          if (!e.delegated && e.same) this.floatAt(this.pHead(P, 2.0), '同類 連擊沒增加，換一種！', 0xb0bec5);
          else if (!e.delegated && e.combo >= 2) this.floatAt(this.pHead(P, 2.0), `換種類 COMBO ${e.combo}`, 0xffee58);
          break;
        case 'stressHigh':
          sfx.warn();
          this.showBanner('壓力過高！', 0xff6054, 1.6, `移動速度 −${Math.round((1 - TUNE.stressHighSpeed) * 100)}%`);
          break;
        case 'overflow':
          sfx.tooMuch();
          this.shake = Math.max(this.shake, 0.3);
          this.floatAt(this.pHead(this.boss, 1.4), `桌上放不下！${e.phone ? '電話' : `${e.count} 份`}被退回`, 0xff5252);
          break;
        case 'stepDone':
          sfx.step();
          this.floatAt(this.pHead(P, 0.9), isWorkDelivery(e.task) ? '修改完成！請交給老闆' : '✔ 下一步', 0x4fc3f7);
          break;
        case 'taskFailed':
          sfx.fail();
          this.floatScreen(this.SW / 2, 200, `${TASK_TYPES[e.task.type].icon} 搞砸了！`, 0xef5350);
          this.shake = 0.3;
          break;
        case 'comboTier':
          sfx.combo();
          this.showBanner(e.mult >= 2 ? 'HOT STREAK!' : 'COMBO!', 0xffa726, 1.4, `KPI ×${e.mult}`);
          break;
        case 'comboBreak':
          sfx.comboBreak();
          this.floatScreen(this.SW - 140, 320, `${e.combo} COMBO 中斷${e.reason === 'late' ? '（逾期）' : e.reason === 'caught' ? '（被抓）' : ''}`, 0x90a4ae);
          break;
        case 'bossWarn': sfx.warn(); break;
        case 'refill':
          sfx.warn();
          this.bossAngryT = 1.2;
          this.setExpr(this.boss, 'angry', 1.5);
          this.showBanner('老闆加碼！', 0xff873b, 1.8, `任務清空，加派 +${TUNE.refillExtra}`);
          break;
        case 'recovery': this.showStatChange(e); break;
        case 'stressTick':
          if (e.amount - TUNE.baseDrain >= 0.5) this.drainFlash = 0.35;
          break;
        case 'promote':
          sfx.win();
          P.jumpT = JUMP_T;
          this.setExpr(P, 'happy', 2.4);
          sfx.voice('player', 'promote', 0.3);
          this.showPromotion(e.rank);
          this.burst(this.pHead(P, 0.2), 0xffd54f, 30, 8);
          break;
        case 'overtime':
          this.say('boss', e.text, 0xfff8d1, 0x533719);
          this.showBanner('老闆稱讚了你！', 0xffc52f, 2.5, '加班任務 KPI ×' + TUNE.overtimeKpi);
          break;
        case 'bossSay': {
          const { delivery } = e;
          const hand = this.boss.model?.getObjectByName('mixamorigRightHand');
          const origin = hand?.getWorldPosition(new THREE.Vector3()) ?? this.pHead(this.boss, -0.8);
          const send = (type, target, arc) => this.fly(origin, () => this.pHead(target, -0.5),
            delivery.duration, TASK_TYPES[type].icon, arc, delivery);
          delivery.playerJobs.forEach((type, i) => send(type, P, 1.6 + i * 0.6));
          delivery.staff.forEach(({ type, coworker }, i) => send(type, this.coworkerViews[coworker.id], 1.2 + i * 0.55));
          this.boss.squashT = 0.15;
          sfx.bossDrop();
          sfx.voice('boss', e.refill ? 'refill' : e.tooMuch ? 'tooMuch' : 'drop');
          this.say('boss', e.text, 0xffffff, 0x111111);
          this.floatAt(this.pHead(this.boss, 0.8), `${e.refill ? '加碼 ' : `第 ${e.wave} 波 `}+${e.count} 份`, e.refill ? 0xff7043 : 0xffa726);
          this.burst(origin, 0xf5ecd2, 4, 3);
          this.shake = Math.max(this.shake, 0.18);
          break;
        }
        case 'bossWorkLanded': {
          const react = target => {
            target.workImpactT = WORK_IMPACT_T;
            this.burst(this.pHead(target, -0.5), 0xffdd93, 5, 2.5);
          };
          if (e.delivery.playerJobs.length) react(P);
          for (const { coworker } of e.delivery.staff) {
            if (coworker.out <= 0 && !coworker.remote?.out && !coworker.remote?.hosp) {
              react(this.coworkerViews[coworker.id]);
            }
          }
          break;
        }
        case 'focus': {
          const t = g.focusTask();
          if (t) sfx.voice('player', 'focus');
          if (t) this.say('player', `先做 ${URGENCY[t.urgency].icon}${TASK_TYPES[t.type].name}`, 0xe3f2fd, 0x0d47a1);
          break;
        }
        case 'tooMuch': sfx.tooMuch(); sfx.voice('player', 'tooMuch', 0.4); this.tooMuchPop = 0.6; this.shake = 0.35; this.bossAngryT = 1.2; break;
        case 'bossOut': sfx.voice('boss', 'out'); this.say('boss', '喂！', 0xffffff, 0x111111); break;
        case 'passed': {
          const cv = this.coworkerViews[e.coworker.id];
          cv.squashT = 0.15;
          this.setExpr(cv, e.mess ? 'angry' : e.coworker.trait === 'rookie' ? 'happy' : 'sweat', 1.6);
          sfx.step();
          this.burst(this.pHead(cv, -0.8), e.mess ? 0x616161 : 0xf5ecd2, e.mess ? 14 : 8, 4);
          if (e.text) {
            sfx.voice(e.coworker.id, e.mess ? 'angry' : e.coworker.trait === 'pushover' ? 'sure' : 'ok');
            this.say(e.coworker.id, e.text, e.mess ? 0xffcdd2 : 0xffffff, e.mess ? 0x8b0000 : 0x333333);
          }
          this.floatAt(this.pHead(cv, 1.2), e.mess ? `🔥 爛攤子 → ${e.coworker.name} 背鍋` : `甩鍋 ${TASK_TYPES[e.task.type].icon} → ${e.coworker.name}`, e.mess ? 0xff8a65 : 0xce93d8);
          break;
        }
        case 'passRemote': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.step();
          this.fly(this.pHead(P, 0.5), this.pHead(cv, 0.3), 0.45, this.jobIcon(e.job), 1.4);
          this.burst(this.pHead(cv, -0.8), e.task.mess ? 0x616161 : 0xf5ecd2, 10, 4);
          this.floatAt(this.pHead(cv, 1.2), `${e.ticket ? '🎫 ' : ''}甩鍋 ${TASK_TYPES[e.task.type].icon} → ${e.coworker.remote.name}${e.ticket ? '（甩不回來）' : ''}`, e.ticket ? 0xffd54f : 0xce93d8);
          break;
        }
        case 'received': {
          if (e.direct && e.fromId != null) this.fly(this.seatHead(e.fromId), this.pHead(P, 0.5), 0.45, this.jobIcon(e.task), 1.4);
          if (e.bounced) this.floatAt(this.pHead(P, 1.9), `↩ ${e.fromName} 把鍋彈回來了！`, 0xff8a65);
          sfx.bossDrop();
          this.shake = 0.25;
          this.floatAt(this.pHead(P, 1.4), `📥 ${e.fromName} 甩來 ${e.mess ? '🔥爛攤子' : `${URGENCY[e.task.urgency].icon}${TASK_TYPES[e.task.type].name}`}${e.locked ? '🔒' : ''}`, e.mess ? 0xff8a65 : 0xce93d8);
          if (!e.locked) sfx.voice('player', 'grudge', 0.3);
          this.say('player', e.locked ? '用甩鍋券丟的…甩不掉' : `${e.fromName}你給我記住`, 0xffebee, 0xb71c1c);
          break;
        }
        case 'passFree': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.perfect();
          this.burst(this.pHead(cv, -0.8), 0xffd54f, 12, 4);
          sfx.voice(e.coworker.id, e.coworker.trait === 'pushover' ? 'sure' : 'ok');
          this.say(e.coworker.id, e.text, 0xfff8e1, 0x5d4037);
          this.floatAt(this.pHead(cv, 1.2), `🎫 甩鍋券 → ${e.coworker.name}（剩 ${e.left} 張）`, 0xffd54f);
          break;
        }
        case 'snitch': {
          const cv = this.coworkerViews[e.coworker.id];
          this.setExpr(cv, 'happy', 2);
          this.setExpr(this.boss, 'angry', 3);
          this.bossAngryT = 1.2;
          sfx.caught();
          sfx.voice(e.coworker.id, 'snitch');
          this.say(e.coworker.id, e.text, 0xfff9c4, 0x6d4c41);
          this.showBanner('被告狀了！', 0xff873b, 1.6, `${e.coworker.name} 跟老闆說了`);
          break;
        }
        case 'snitchPlan': {
          const cv = this.coworkerViews[e.coworker.id];
          this.setExpr(cv, 'happy', 2);
          sfx.voice(e.coworker.id, 'plan');
          this.say(e.coworker.id, e.text, 0xfff9c4, 0x6d4c41);
          break;
        }
        case 'snitchGo': {
          sfx.warn();
          sfx.voice(e.coworker.id, 'snitch');
          this.say(e.coworker.id, '老闆～我跟你說喔', 0xfff9c4, 0x6d4c41);
          this.showBanner('快攔住她！', 0xff6054, 1.8, `${e.coworker.name} 要去告狀了`);
          break;
        }
        case 'snitchStopped': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.perfect();
          this.setExpr(cv, 'sweat', 2);
          sfx.voice(e.coworker.id, 'stop');
          this.say(e.coworker.id, e.text, 0xffffff, 0x333333);
          this.floatAt(this.pHead(cv, 1.2), '✋ 攔下來了！', 0x81c784);
          break;
        }
        case 'shove': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.step();
          cv.squashT = 0.15;
          this.setExpr(cv, 'angry', TUNE.shoveAngry);
          sfx.voice(e.coworker.id, 'angry');
          this.say(e.coworker.id, e.text, 0xffcdd2, 0x8b0000);
          this.burst(this.pHead(cv, -0.8), 0xf5ecd2, 8, 4);
          this.shake = Math.max(this.shake, 0.12);
          break;
        }
        case 'coworkerBreak': {
          const cv = this.coworkerViews[e.coworker.id];
          cv.jumpT = JUMP_T;
          sfx.tooMuch();
          sfx.voice(e.coworker.id, 'break') || sfx.voice(e.coworker.id, 'angry');
          this.say(e.coworker.id, e.text, 0xffcdd2, 0x8b0000);
          this.burst(this.pHead(cv, -0.6), 0xf5ecd2, 24, 9);
          this.showBanner('同事崩潰！', 0xff6054, 2, `${e.coworker.name} 丟回 ${e.count} 份急件`);
          this.shake = 0.4;
          break;
        }
        case 'rookieFail': {
          const cv = this.coworkerViews[e.coworker.id];
          this.setExpr(cv, 'panic', 2);
          sfx.warn();
          sfx.voice(e.coworker.id, 'fail');
          this.say(e.coworker.id, e.text, 0xffffff, 0x333333);
          this.burst(this.pHead(cv, -0.6), 0x616161, 12, 5);
          this.floatAt(this.pHead(cv, 1.5), `🐣 ${e.coworker.name} 搞砸了：🔥爛攤子飛回來`, 0xff7043);
          break;
        }
        case 'messStart':
          sfx.warn();
          this.floatAt(this.pHead(P, 1.3), `🔥 ${TASK_TYPES[e.task.type].name} 搞砸了！${e.task.messMax ?? TUNE.messTime} 秒內甩給同事`, 0xff7043);
          this.shake = Math.max(this.shake, 0.15);
          break;
        case 'grudgeBurst': {
          const cv = this.coworkerViews[e.coworker.id];
          sfx.tooMuch();
          sfx.voice(e.coworker.id, 'angry');
          this.say(e.coworker.id, e.text, 0xffcdd2, 0x8b0000);
          this.burst(this.pHead(cv, -0.8), 0xf5ecd2, 20, 8);
          this.showBanner('急件退回！', 0xce93d8, 1.8, `${e.coworker.name} 丟回 ${e.count} 份急件`);
          this.shake = 0.35;
          break;
        }
        case 'passCaught':
          this.setExpr(this.boss, 'angry', 3);
          this.bossPointT = 1.1;
          this.setExpr(P, 'panic', 1.5);
          sfx.caught();
          sfx.voice('boss', 'pass');
          sfx.voice('player', 'caught', 1);
          this.say('boss', '自己的工作自己做！', 0xffcdd2, 0x8b0000);
          this.shake = 0.25;
          break;
        case 'caught':
          this.setExpr(this.boss, 'angry', 3);
          this.bossPointT = 1.1;
          this.setExpr(P, 'panic', 1.5);
          sfx.caught();
          sfx.voice('boss', 'caught');
          sfx.voice('player', 'caught', 0.8);
          this.say('boss', e.snack ? '我聽到拆包裝的聲音了！' : '又在摸魚？', 0xffcdd2, 0x8b0000);
          break;
        case 'pocketDone':
          this.floatAt(this.pHead(P, 1.0), e.name === POCKET_ITEMS.chocolate.name ? '巧克力吃完了' : '紓壓球用完了', 0xffdf9e);
          break;
        case 'coffee':
          this.coffeeServedAt = performance.now() / 1000;
          sfx.coffee();
          break;
        case 'phoneRing': sfx.phone(); this.floatAt(this.gp(STATIONS.phone.x + 100, STATIONS.phone.y - 50, 2), '📞 鈴鈴鈴！', 0x81c784); break;
        case 'gameOver': (e.result === 'win' ? sfx.win : sfx.lose)(); break;
        case 'bell': // 18:00 下班鐘：畫面凍結、鏡頭拉遠、沒做完的工作冒煙退場（單人送醫也走這裡，提早收工）
          if (e.hospital) { sfx.lose(); this.showBanner('送醫院！', 0xff6054, 2.6, `體力耗盡，${g.backDay.name}回來上班`); }
          else { sfx.bell(); this.showBanner('下班了！', 0xffc52f, 2.6, this.game.clock()); }
          this.shake = 0.3;
          this.smokeT = 0;
          this.bellDust = e.left;
          break;
        case 'hospital': // 多人：送醫院，今天剩下的時間觀戰，明天回來
          sfx.lose();
          this.showBanner('送醫院！', 0xff6054, 2.6, '體力耗盡，明天回來上班');
          break;
        case 'hint':
          if (g.mode === 'shop') { this.shopMsg = `⚠️ ${e.text}`; this.showShop(); break; }
          if (!this.hintCool || this.hintCool <= 0) {
            if (e.text.includes('喘不過氣')) sfx.voice('player', 'tired');
            this.say('player', e.text, 0xffffff, 0x333333); this.hintCool = 1.2;
          }
          break;
        case 'incoming': // 別人甩來的工作開始飛
          sfx.warn();
          this.fly(this.seatHead(e.fromId), this.pHead(P, 0.5), TUNE.bounceWindow * TUNE.bounceAt, this.jobIcon(e.job), 2.2);
          if (this.seatView(e.fromId)) this.seatView(e.fromId).squashT = 0.15;
          break;
        case 'bounced':
          sfx.perfect();
          this.hitstop = 0.06;
          this.fly(this.pHead(P, 0.5), this.seatHead(e.to), 0.45, this.jobIcon(e.job), 1.4);
          this.burst(this.pHead(P, 0.5), 0xffd54f, 16, 6);
          this.floatAt(this.pHead(P, 1.4), `↩ 已讀不回！彈回給 ${e.toName}`, 0xffd54f);
          sfx.voice('player', 'bounce');
          this.say('player', pickLine(['不好意思，這不是我的', '已讀不回', '退回原寄件人', '你自己的鍋自己背']), 0xfff8e1, 0x5d4037);
          break;
        case 'bounceMiss':
          sfx.miss();
          this.shake = Math.max(this.shake, 0.2);
          this.floatAt(this.pHead(P, 1.0), '彈歪了！時限縮短', 0xef5350);
          break;
        case 'tip': this.tutorQueue.push({ id: e.id, name: e.name, text: this.tipText(e.id, e.name), label: /^(cw|ev)_/.test(e.id) ? '同事個性' : /^mg_/.test(e.id) ? '新工作' : '新人教學' }); break;
        case 'bought': sfx.good(); this.shopMsg = `✔ 買了 ${e.effect.icon} ${e.effect.name}（-${e.price}）`; this.showShop(); break;
        case 'reroll': sfx.good(); this.shopMsg = '🔄 重新進貨了'; this.showShop(); break;
        case 'quotaMet': sfx.win(); this.showBanner('業績達標！', 0x35d9ea, 1.8); break;
      }
    }
  }

  drawMeeting(head) {
    const { leadWork: { meeting }, stage, over } = this.game;
    const panel = this.meetingPanel;
    panel.hidden = !meeting || stage !== 'play' || !!over;
    if (panel.hidden) return;
    const { text, progress } = leadWorkStatus(meeting.task, meeting);
    panel.firstElementChild.textContent = text;
    panel.lastElementChild.value = progress;
    this.placeWorkPanel(panel, head);
  }

  placeWorkPanel(panel, head) {
    const [x, y] = this.project(head);
    const margin = panel.offsetWidth / 2 + 12;
    const safeX = Math.max(margin, Math.min(this.SW - margin, x));
    const safeY = Math.max(panel.offsetHeight + 12, Math.min(H - 14, y - 12));
    const transform = `translate(${safeX}px, ${safeY}px) translate(-50%, -100%)`;
    if (panel.style.transform !== transform) panel.style.transform = transform;
  }

  drawManagementPractice(head) {
    const g = this.game;
    const management = g.management;
    const playing = management.enabled && g.stage === 'play' && !g.over;
    const data = playing ? management.presentation : null;
    const panel = this.conferencePanel;
    const dice = data?.dice;
    const bossWon = dice?.[1] != null && !data.rollId && dice[0] > dice[1];
    const quote = bossWon ? data.line : '';
    this.conferenceBossQuote.hidden = !quote;
    if (quote && this.conferenceBossQuote.textContent !== quote) this.conferenceBossQuote.textContent = quote;
    panel.hidden = !data || !!dice;
    this.conferenceDuel.hidden = !dice;
    this.conferenceSpeech.hidden = !data?.line && !dice?.[0];
    const playerDie = dice?.[1];
    this.conferenceDie.hidden = !playerDie;
    if (data) {
      if (dice) {
        this.conferenceDuel.firstElementChild.textContent = data.title;
        this.conferenceDuel.querySelector('.conference-boss-score').textContent = dice[0] + ' 點';
        const score = this.conferenceDuel.querySelector('.conference-player-score');
        score.textContent = data.rollId ? '擲骰中' : playerDie ? playerDie + ' 點' : '待擲';
      } else {
        const [title, progress] = panel.children;
        title.textContent = data.title;
        progress.hidden = data.progress == null;
        progress.value = data.progress ?? 0;
        this.placeWorkPanel(panel, head);
      }
      if (!this.conferenceSpeech.hidden) {
        const [line, bossDie] = this.conferenceSpeech.children;
        line.textContent = data.line && !quote ? `老闆：「${data.line}」` : '';
        bossDie.hidden = !data.dice?.[0];
        bossDie.textContent = data.dice?.[0] ? `🎲 ${data.dice[0]} 點` : '';
        this.placeWorkPanel(this.conferenceSpeech, this.pHead(this.boss, 0.85));
      }
      if (playerDie) {
        const cube = this.conferenceDie.firstElementChild;
        const [x, y] = DIE_FACES[playerDie - 1].turn;
        cube.style.setProperty('--die-x', `${-x}deg`);
        cube.style.setProperty('--die-y', `${-y}deg`);
        if (data.rollId && this.conferenceDie.rollId !== data.rollId) {
          cube.getAnimations().forEach(animation => animation.cancel());
          cube.animate([
            { transform: 'translate(-54px, -48px) scale(.75) rotateX(0deg) rotateY(0deg)' },
            { offset: .72, transform: `translate(6px, 7px) rotateX(${590 - x}deg) rotateY(${605 - y}deg)` },
            { transform: `rotateX(${720 - x}deg) rotateY(${720 - y}deg)` },
          ], { duration: MANAGEMENT.conference.rollSeconds * 1000, easing: 'cubic-bezier(.22,.65,.42,1)' });
          this.conferenceDie.rollId = data.rollId;
        } else if (!data.rollId) cube.getAnimations().forEach(animation => animation.cancel());
      } else this.conferenceDie.rollId = null;
    }
    const showLoad = playing && !g.workLocked && !g.minigame &&
      g.tasks.some(task => !task.mess && (task.type === 'assignWork' && !task.step || task.background || management.canSelect(task)));
    const near = showLoad ? management.coworkerAtPlayer() : null;
    for (const coworker of g.coworkers) {
      const label = this.managementLabels[coworker.id];
      label.hidden = !showLoad || !!coworker.remote || coworker.out > 0;
      if (label.hidden) continue;
      const [title, progress, detail] = label.children;
      const busy = management.busy(coworker);
      const job = management.jobFor(coworker);
      title.textContent = `${coworker.name}・${busy.text} ${busy.value}%`;
      progress.value = busy.value;
      progress.style.accentColor = busy.color;
      const atCoworker = near === coworker && g.here() === 'coworker';
      if (job) {
        detail.textContent = job.background.remaining <= 0 ? (atCoworker ? '按工作鍵領取成果' : '✓ 成果待領取') :
          `執行中・${Math.ceil(job.background.remaining)}s`;
      } else if (atCoworker) {
        const task = g.focusTask();
        detail.textContent = task?.type === 'assignWork' ? '按工作鍵指派給這位同事' :
          task && g.focusId === task.id ? `按工作鍵委派「${TASK_TYPES[task.type].name}」` :
          management.canDelegate ? '先點選工作卡，再按工作鍵委派' : '';
      } else detail.textContent = '';
      detail.hidden = !detail.textContent;
      this.placeWorkPanel(label, this.pHead(this.coworkerViews[coworker.id], 0.14));
    }
  }

  // ---------- 工作單 ----------
  makeTicket(task) {
    const def = TASK_TYPES[task.type];
    const g = this.game;
    const practice = g.practiceRank !== null && !isLeadWork(task) && !isManagementCard(task);
    const e = document.createElement('div');
    e.className = `ticket u${task.urgency}`;
    const steps = def.steps.map((s, i) => {
      return `<span class="st"><img alt="${STATIONS[s]?.name ?? '同事'}" src="${workIcon(s)}"></span>${i < def.steps.length - 1 ? '<span class="ar">›</span>' : ''}`;
    }).join('');
    e.innerHTML = `<span class="t-main"><img src="${workIcon(def.steps[task.step])}" alt=""></span>`
      + `<div class="t-title">${def.name}</div><div class="t-place"></div>`
      + (task.urgency ? '<span class="t-tag"><img src="assets/ui/lowpoly/icon-urgent.svg" alt="">急</span>' : '')
      + `<div class="t-steps">${steps}</div><span class="t-countdown"${practice ? ' hidden' : ''}></span>`
      + `<div class="t-pause">⏸</div><div class="t-mess"></div><div class="t-prog"></div><div class="t-time"${practice ? ' hidden' : ''}><i></i></div>`
      + '<span class="t-stack"></span><span class="t-chip"></span>';
    let delivery;
    if (task.type === 'reviseAgain' || isLeadWork(task) || g.management.enabled) {
      delivery = document.createElement('small');
      const inCard = task.type !== 'reviseAgain';
      delivery.className = inCard ? 'lead-ticket-status' : 'delivery-status';
      if (inCard) e.append(delivery);
      else e.querySelector('.t-steps').append(delivery);
    }
    if (g.management.canDelegate) e.addEventListener('click', () => {
      if (!g.workLocked && !g.minigame && g.management.canPick(task) && g.tasks.includes(task)) g.focusId = task.id;
    });
    e.style.opacity = 0;
    this.ticketsEl.appendChild(e);
    return { e, delivery, stack: e.querySelector('.t-stack'), chip: e.querySelector('.t-chip'), x: 0, y: 0, alpha: 0, main: e.querySelector('.t-main img'), place: e.querySelector('.t-place'), steps: [...e.querySelectorAll('.st')], pause: e.querySelector('.t-pause'), mess: e.querySelector('.t-mess'), stepsEl: e.querySelector('.t-steps'), prog: e.querySelector('.t-prog'), time: e.querySelector('.t-time i') };
  }

  syncTickets(dt) {
    const g = this.game;
    const alive = new Set(g.tasks.map((t) => t.id));
    for (const [id, c] of this.tickets) {
      if (!alive.has(id)) {
        c.alpha -= dt * 4;
        c.e.style.opacity = Math.max(0, c.alpha);
        if (c.alpha <= 0) { c.e.remove(); this.tickets.delete(id); }
      }
    }
    const focus = g.focusTask();
    const byPriority = (a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft;
    let mostUrgent;
    const blink = Math.floor(performance.now() / 200) % 2;
    // 同種類 + 同一站的工作疊成一落（像牌下有牌）：最上面是焦點 / 最急的，其他往右下偏移
    const groups = new Map();
    for (const t of g.tasks) {
      if (!t.mess && t.urgency > 0 && (!mostUrgent || byPriority(t, mostUrgent) < 0)) mostUrgent = t;
      const key = t.mess ? `mess${t.id}` : `${t.type}:${t.step}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    }
    const layout = new Map(); // task id -> { slotX, layer, size }
    const cardWidth = 184, gap = 10;
    let slotX = 0;
    for (const list of groups.values()) {
      list.sort(byPriority);
      const fi = focus ? list.findIndex((t) => t.id === focus.id) : -1;
      if (fi > 0) list.unshift(list.splice(fi, 1)[0]);
      list.forEach((t, k) => layout.set(t.id, { slotX, layer: k, size: list.length }));
      slotX += cardWidth + gap + Math.min(list.length - 1, 3) * 10;
    }
    const rowWidth = slotX - gap;
    const rowLeft = Math.max(0, (this.queueRect().w - rowWidth) / 2);
    g.tasks.forEach((t) => {
      const L = layout.get(t.id);
      const lay = Math.min(L.layer, 3);
      const tx = rowLeft + L.slotX + lay * 10, ty = lay * 8;
      let c = this.tickets.get(t.id);
      if (!c) {
        c = this.makeTicket(t);
        c.x = tx + (L.slotX > 0 ? cardWidth / 2 : 0);
        c.y = ty;
        this.tickets.set(t.id, c);
      }
      c.alpha = Math.min(1, c.alpha + dt * 5);
      c.e.style.zIndex = 100 - L.layer;
      // 最上面那張才顯示：疊了幾份、這份完成後連擊會不會增加
      const top = L.layer === 0;
      c.stack.style.display = top && L.size > 1 ? 'block' : 'none';
      if (top && L.size > 1) c.stack.textContent = `×${L.size}`;
      const showCombo = top && !t.mess && g.lastType != null;
      c.chip.style.display = showCombo ? 'block' : 'none';
      if (showCombo) {
        const same = g.lastType === t.type;
        c.chip.className = `t-chip ${same ? 'same' : 'swap'}`;
        c.chip.textContent = same ? '同類 +0' : '換類 +1';
      }
      c.x += (tx - c.x) * Math.min(1, dt * 12);
      c.y += (ty - c.y) * Math.min(1, dt * 12);
      c.e.style.opacity = c.alpha;
      c.e.style.transform = `translate(${c.x}px, ${c.y}px)`;
      // Remember each category's position, including the slot it just completed in.
      this.comboSlots ??= new Map();
      if (top) this.comboSlots.set(t.type, { x: c.x, y: Math.min(L.size - 1, 3) * 8, width: (c.w ||= c.e.offsetWidth) });
      const def = TASK_TYPES[t.type];
      c.steps.forEach((st, k) => { st.className = 'st ' + (k < t.step ? 'done' : k === t.step ? 'cur' : 'next'); });
      const delivering = isWorkDelivery(t);
      const status = leadWorkStatus(t, g.leadWork.meeting) ?? g.management.taskStatus(t);
      const delegated = !!t.background && t.type !== 'assignWork';
      c.e.classList.toggle('management-timed-card', isManagementCard(t) || delegated);
      if (delegated) {
        c.e.querySelector('.t-countdown').hidden = false;
        c.time.parentElement.hidden = false;
      }
      if (c.delivery) {
        const text = status?.text ?? (delivering ? '等待交付' : '');
        if (c.delivery.textContent !== text) c.delivery.textContent = text;
        const detail = status?.detail ?? text;
        if (c.delivery.title !== detail) c.delivery.title = detail;
        c.steps[0].classList.toggle('delivery-done', delivering);
      }
      const ratio = Math.max(0, t.timeLeft / t.deadline);
      const station = def.steps[t.step];
      const iconSrc = t.mess ? 'assets/ui/lowpoly/icon-mess.svg' : workIcon(t.background ? 'coworker' : station);
      if (c.main.getAttribute('src') !== iconSrc) c.main.src = iconSrc;
      c.place.textContent = t.mess ? '找同事甩鍋' : (status?.text ?? `去${STATIONS[station]?.name ?? '同事身邊'}`);
      c.e.classList.toggle('urgent-shake', mostUrgent?.id === t.id);
      c.e.classList.toggle('urgent-fast', ratio < 0.25);
      (c.countdown ??= c.e.querySelector('.t-countdown')).textContent = `${Math.ceil(Math.max(0, t.mess ? t.messLeft : t.timeLeft))}s`;
      c.time.style.width = `${Math.min(1, ratio) * 100}%`;
      c.time.style.background = hex(ratio > 0.5 ? 0x66bb6a : ratio > 0.25 ? 0xffca28 : 0xef5350);
      const need = t.step < def.steps.length ? g.needHits(t) : 0;
      c.prog.style.width = `${Math.min(1, status?.progress ?? (delivering ? 1 : need ? t.progress / need : 0)) * 100}%`;
      const selectedForCoworker = g.management.canPick(t) && g.focusId === t.id;
      const isFocus = focus?.id === t.id || selectedForCoworker;
      c.e.classList.toggle('management-selected', selectedForCoworker);
      c.e.classList.toggle('management-pickable', !g.workLocked && g.management.canPick(t));
      c.e.classList.toggle('focus', !!isFocus);
      c.e.classList.toggle('blink', ratio < 0.25 && !!blink);
      c.pause.style.display = !isFocus && !t.mess && !delivering && (t.progress > 0 || t.step > 0) ? 'block' : 'none';
      // 爛攤子：冒煙倒數，只能拿去甩鍋
      c.e.classList.toggle('mess', !!t.mess);
      c.stepsEl.style.display = t.mess ? 'none' : 'flex';
      c.mess.style.display = t.mess ? 'block' : 'none';
      if (t.mess) {
        const left = Math.max(0, t.messLeft);
        c.mess.textContent = `🔥 爛攤子 ${left.toFixed(1)}s 快甩鍋！`;
        c.time.style.width = `${Math.min(1, left / (t.messMax ?? TUNE.messTime)) * 100}%`;
        c.time.style.background = blink ? '#ff6d00' : '#d50000';
        c.e.classList.toggle('blink', !!blink);
        c.e.style.transform = `translate(${c.x + (Math.random() - 0.5) * 2}px, ${c.y}px)`;
      }
    });
  }

  // 工作列的量測結果（有快取；沒顯示時量到 0 就不存，下一幀再量）
  queueRect() {
    if (!this.queueBox) {
      const q = this.ticketsEl;
      const box = { w: q.clientWidth, h: q.clientHeight, left: q.offsetLeft, top: q.offsetTop };
      if (!box.w) return box;
      this.queueBox = box;
      this.queueScroll = q.scrollLeft;
    }
    return this.queueBox;
  }

  drawHudMeter(el, value, opts = {}) {
    const fill = el._fill ??= el.querySelector('.fill');
    el.classList.toggle('meter-danger', !!opts.danger);
    fill.style.width = `calc(${value}% - ${value / 100 * 4}px)`;
    fill.style.background = hex(opts.color);
  }

  // ---------- 表情 ----------
  // 事件觸發的表情優先（exprT 秒），時間到就回到依狀態決定的表情
  setExpr(c, kind, time) { c.expr = kind; c.exprT = time; this.applyFace(c, kind); }
  faceFor(c, dt, kind) {
    c.exprT = Math.max(0, c.exprT - dt);
    if (c.exprT > 0) return;
    c.expr = kind;
    this.applyFace(c, kind);
  }
  applyFace(c, kind) {
    if (!c.face || c.faceKind === kind) return;
    c.faceKind = kind;
    c.face.material.map = faceTex(kind);
  }

  // 往上飄、慢慢變大的煙（蒸氣、腳步揚塵）
  puff(v, color, vy = 2, size = 0.2) {
    const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.scale.setScalar(size * (0.8 + Math.random() * 0.5));
    m.position.copy(v);
    m.position.x += (Math.random() - 0.5) * 0.3;
    m.position.z += (Math.random() - 0.5) * 0.3;
    m.userData = { vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, vy, life: 0.7, spin: 2, smoke: true };
    this.scene.add(m);
    this.particles.push(m);
  }

  // ---------- 角色動作 ----------
  animChar(c, x, y, dt, { moving, running, working, face, down, heavy, pose, poseProgress }) {
    // 有 .glb 模型且帶動畫：播模型自己的動畫（下面的方塊四肢擺動照算，但方塊已隱藏）
    const pos = new THREE.Vector3(wx(x), 0, wz(y));
    const d = pos.clone().sub(c.root.position);
    if (c.mixer) {
      setCharAnim(c, pose ?? (down ? 'down' : working === 'pet' ? 'pet' : moving ? (running ? 'run' : 'walk')
        : working === 'drink' ? 'drink' : working === 'phone' ? 'phone' : working === 'typing' ? 'work' : 'idle'));
      if (poseProgress != null && c.animState === pose) {
        const action = c.actions[pose];
        action.paused = true;
        action.time = action.getClip().duration * poseProgress;
      }
      // 走路 / 跑步動畫速度跟著實際移速（累了變慢、加速升級變快），腳才不會在地上滑
      const act = moving && c.actions[c.animState];
      if (act && dt > 0 && (c.animState === 'walk' || c.animState === 'run')) {
        const sp = d.length() / dt;
        act.timeScale = THREE.MathUtils.clamp(sp / (c.animState === 'run' ? c.runSpeed : c.walkSpeed), 0.5, 2.2);
      }
      c.mixer.update(dt);
    }
    c.root.position.copy(pos);
    let target = c.heading;
    if (face != null) target = face;
    else if (d.lengthSq() > 1e-6) target = Math.atan2(d.x, d.z);
    let diff = target - c.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    c.heading += diff * Math.min(1, dt * 14);
    c.root.rotation.y = c.heading;

    const now = performance.now() / 1000;
    if (moving) {
      c.walkT += dt * 12;
      const s = Math.sin(c.walkT);
      c.legL.rotation.x = s * 0.7; c.legR.rotation.x = -s * 0.7;
      c.armL.rotation.x = -s * 0.6; c.armR.rotation.x = s * 0.6;
      c.body.position.y = Math.abs(Math.cos(c.walkT)) * 0.12;
    } else {
      c.legL.rotation.x *= 0.7; c.legR.rotation.x *= 0.7;
      c.body.position.y = 0;
      if (working === 'typing' || working === 'stand') {
        c.armL.rotation.x = -1.1 + Math.sin(now * 30) * 0.15;
        c.armR.rotation.x = -1.1 - Math.sin(now * 30) * 0.15;
        c.body.position.y = Math.abs(Math.sin(now * 20)) * 0.03;
      } else if (working === 'phone') { // 方塊版：右手拿話筒貼耳朵
        c.armR.rotation.x = -2.5; c.armL.rotation.x *= 0.7;
      } else if (working === 'drink') {
        c.armR.rotation.x = -1.9; c.armL.rotation.x *= 0.7;
        c.head.rotation.x = -0.25;
      } else {
        c.armL.rotation.x *= 0.7; c.armR.rotation.x *= 0.7;
      }
    }
    if (working !== 'drink') c.head.rotation.x *= 0.8;

    // 壓扁拉伸：走路每一步落地壓扁、騰空拉長；完成工作跳一下；落地再壓一下
    let sy = 1;
    if (moving) {
      const air = Math.abs(Math.cos(c.walkT));
      sy = heavy ? 0.9 + 0.12 * air : 0.93 + 0.12 * air;
      if (heavy) c.body.position.y *= 0.5;
      // 老闆重踏：每一步揚起灰塵
      const n = Math.floor(c.walkT / Math.PI);
      if (heavy && n !== c.stepN) {
        c.stepN = n;
        for (let i = 0; i < 3; i++) this.puff(c.root.position.clone().setY(0.1), 0xd8c3a0, 0.5, 0.14);
      }
    }
    if (c.jumpT > 0) {
      c.jumpT -= dt;
      const t = 1 - Math.max(0, c.jumpT) / JUMP_T;
      c.body.position.y = Math.sin(t * Math.PI) * 0.8;
      sy = 1 + Math.sin(t * Math.PI) * 0.18;
      if (c.jumpT <= 0) c.squashT = 0.14;
    }
    if (c.squashT > 0) {
      c.squashT -= dt;
      sy = 1 - 0.28 * Math.max(0, c.squashT) / 0.14;
    }
    if (c.workImpactT > 0) {
      c.workImpactT = Math.max(0, c.workImpactT - dt);
      const phase = 1 - c.workImpactT / WORK_IMPACT_T;
      c.body.position.y += 0.32 * Math.sin(Math.PI * phase);
      sy *= 1 - 0.12 * Math.cos(2 * Math.PI * phase) * (1 - phase);
    }
    const sxz = 1 / Math.sqrt(sy);
    c.body.scale.set(sxz, sy, sxz);
  }

  // ---------- 每幀 ----------
  update(dt) {
    const g = this.game, p = g.player, b = g.boss;
    const cat = g.cat, visual = this.officeCat;
    if (visual) {
      visual.root.position.set(wx(cat.x), 0, wz(cat.y));
      const turn = cat.angle - visual.root.rotation.y;
      visual.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 10);
      if (visual.state !== cat.state) {
        visual.actions[visual.state]?.fadeOut(0.18);
        visual.actions[cat.state].reset().fadeIn(0.18).play();
        visual.state = cat.state;
      }
      visual.mixer.update(dt);
    }
    const now = performance.now() / 1000;
    this.hintCool = (this.hintCool ?? 0) - dt;

    // 玩家
    const P = this.player;
    const working = p.working;
    const conferencing = g.management.meeting && g.management.meeting.phase !== 'entering';
    const atKeyboard = this.creamDesk && working === 'pc' && P.actions?.work;
    this.animChar(P, atKeyboard ? 377 : p.x, atKeyboard ? 235 : p.y, dt, {
      moving: p.moving,
      running: p.running,
      // 電腦 = 坐下打字（彈鋼琴）；印表機、交給老闆 = 站著（模型版不坐，方塊版照樣擺手）
      working: this.workAnim(working),
      face: conferencing ? Math.atan2(b.x - p.x, b.y - p.y) : working === 'pet' ? Math.atan2(cat.x - p.x, cat.y - p.y) : working ? FACE[working] : null,
    });
    P.root.visible = g.mode !== 'hospital'; // 多人住院中：人在醫院，辦公室裡看不到自己
    // 寫程式坐下（彈鋼琴動畫是坐姿）：椅子滑到身體下面，椅面壓低一點配合坐姿；離開就滑回去
    const ch = this.myChair;
    if (ch) {
      const sit = working === 'pc' && P.animState === 'work';
      const home = ch.userData.home;
      const k = Math.min(1, dt * 10);
      const to = sit ? P.root.position.clone().add(new THREE.Vector3(0, 0, 0.15)) : home.pos;
      ch.position.lerp(to, k);
      ch.rotation.y += ((sit ? Math.PI : home.rot) - ch.rotation.y) * k;
      ch.scale.y += ((sit ? 0.75 : 1) - ch.scale.y) * k;
    }
    // 跑步：腳邊揚起灰塵
    this.runDustT = (this.runDustT ?? 0) - dt;
    if (p.running && this.runDustT <= 0) {
      this.runDustT = 0.07;
      const v = P.root.position.clone();
      v.y = 0.1;
      this.puff(v, 0xd8c8b0, 0.6, 0.14);
    }
    const flash = Math.floor(performance.now() / 250) % 2;
    this.drainFlash = Math.max(0, (this.drainFlash ?? 0) - dt);
    const tint = this.drainFlash > 0 ? 0x601818 : g.staminaRatio < 0.25 && flash ? 0x303050 : g.stress > g.stressMax * 0.75 && flash ? 0x602020 : 0x000000;
    P.mats.forEach((m) => m.emissive.setHex(tint));
    P.body.position.x = g.stress > g.stressMax * 0.75 && !working ? (Math.random() - 0.5) * 0.06 : 0;
    // 表情：輸了 → 暈；壓力爆 / TOO MUCH → 驚恐；沒體力 → 黑眼圈；忙 → 冒汗（門檻跟著拉霸的壓力上限走）
    const lost = g.over && g.over !== 'win';
    this.faceFor(P, dt, lost ? 'dizzy' : g.stress > g.stressMax * 0.75 || g.tooMuch ? 'panic' : g.staminaRatio < 0.35 ? 'tired'
      : g.stress > g.stressMax * 0.45 || g.tasks.length >= 4 || g.tasks.some((t) => t.mess) ? 'sweat' : 'normal');

    // 老闆
    const B = this.boss;
    B.root.visible = true;
    this.bossPointT = Math.max(0, (this.bossPointT ?? 0) - dt);
    this.bossAngryT = Math.max(0, (this.bossAngryT ?? 0) - dt);
    const bossMoving = (b.state === 'out' || b.state === 'back' || !!b.moving) && !(b.react > 0);
    const openingDoor = b.state === 'inside' && b.doorProgress > 0;
    const bossPose = openingDoor ? 'door'
      : this.bossPointT > 0 ? 'point'
      : b.state === 'drop' ? 'throw'
      : !bossMoving && (this.bossAngryT > 0 || g.tooMuch) ? 'angry'
      : !bossMoving && b.state === 'inside' ? 'look' : null;
    if (B.actions?.throw) B.actions.throw.timeScale = B.actions.throw.getClip().duration / 1.35;
    if (B.actions?.point) B.actions.point.timeScale = B.actions.point.getClip().duration / 1.1;
    const bossFace = openingDoor ? 0 : conferencing || b.state === 'drop' ? Math.atan2(p.x - b.x, p.y - b.y) : null;
    this.animChar(B, b.x, b.y, dt, { moving: bossMoving, face: bossFace, heavy: true, pose: bossPose,
      poseProgress: openingDoor ? b.doorProgress : null });
    updateBossPose(B, b, p, dt);
    // 你手上工作爆量、或任務清空要加碼時：臉紅、頭頂冒蒸氣
    this.faceFor(B, dt, g.tooMuch || g.refillPending ? 'angry' : 'stern');
    const bossMad = B.root.visible && B.expr === 'angry';
    // 方塊版只讓皮膚泛紅；換成 .glb 時沒有分皮膚材質，就整隻淡淡泛紅
    const madMats = B.model ? B.mats : [B.skinMat];
    madMats.forEach((m) => m.emissive.setHex(bossMad ? (B.model ? 0x300800 : 0x6a1200) : 0x000000));
    this.steamT = (this.steamT ?? 0) - dt;
    if (bossMad && this.steamT <= 0) {
      this.steamT = 0.08;
      this.puff(this.pHead(B, 0.1), 0xffffff, 1.6, 0.16);
    }

    // 同事：怨氣滿了會發抖；站在旁邊時圈圈亮起來、轉頭看你
    const near = g.coworkerAt(p.x, p.y);
    for (const c of g.coworkers) {
      const v = this.coworkerViews[c.id];
      v.root.visible = v.stack.visible = !c.leftOffice;
      v.ring.visible = false; // 甩鍋改用 G 鍵 / 甩鍋搖桿，同事座位地上不畫圈（建立時也是 false，這裡別再打開）
      if (c.leftOffice) {
        this.cwLabels[c.id].style.display = 'none';
        this.cwMoods[c.id].style.display = 'none';
        continue;
      }
      this.cwLabels[c.id].style.display = '';
      const meetingRoute = g.leadWork.walkers.get(c);
      const isNear = near && near.id === c.id && !c.trip && !meetingRoute;
      const out = c.out > 0;
      const pile = c.pile ?? [];
      // 坐在這個位子的玩家：桌上工作堆、表情跟著他手上的份數
      const rst = c.remote && !c.remote.out ? this.net?.status[c.remote.id] : null;
      const load = rst ? rst.tasks ?? 0 : pile.length + (c.bossJobs ?? 0);
      const facesPlayer = !out && (isNear || (meetingRoute && !meetingRoute.returning));
      const face = facesPlayer ? Math.atan2(wx(p.x) - wx(c.x), wz(p.y) - wz(c.y)) : (c.restHeading ?? Math.PI);
      const errandFace = c.trip && !meetingRoute ? (c.trip.phase === 'use' ? FACE[c.trip.station] ?? null : null) : face;
      const hosp = !!c.remote?.hosp && !c.remote.out; // 這位玩家住院中：在座位上躺平、不收甩鍋
      const down = out || hosp;
      const live = this.remoteLive(c, dt);
      const seated = !!c.seat && !c.remote && !c.trip && !meetingRoute && !down;
      if (live) {
        // 其他玩家上班中：角色跟著他真正的位置走、在工作站做事
        this.animChar(v, live.x, live.y, dt, { moving: live.m > 0, running: live.m === 2, working: this.workAnim(live.w), face: live.w === 'pet' ? Math.atan2(cat.x - live.x, cat.y - live.y) : FACE[live.w] });
      } else {
        if (seated && v.actions?.work) v.actions.work.timeScale = load ? 1 : 0.18;
        this.animChar(v, c.x, c.y, dt, {
          moving: !!c.moving && !down,
          running: !!c.running && !down,
          working: seated ? 'typing' : c.working ?? (c.remote && !isNear && !down && load ? 'typing' : null),
          face: c.working === 'pet' ? Math.atan2(cat.x - c.x, cat.y - c.y) : seated ? FACE.pc : c.moving ? null : errandFace, down,
        });
        if (seated && !v.model) {
          v.legL.rotation.x = v.legR.rotation.x = -1.25;
          v.head.rotation.x = load ? 0.28 : 0.1;
        }
      }
      // 頭上的小圖示
      const mood = this.cwMoods[c.id];
      if (mood) {
        const tr = c.trip;
        const icon = down ? '' : c.angry > 0 ? '💢' : tr?.kind === 'snitch' ? (tr.phase === 'go' ? '🤭💬' : '')
          : c.snitchPending ? '🤭' : tr && tr.phase !== 'back' ? (STATIONS[tr.station]?.icon ?? '') : '';
        if (mood.textContent !== icon) mood.textContent = icon;
        mood.style.display = icon ? 'block' : 'none';
        // 放在頭的右上角，避開正上方的對話泡泡
        if (icon) this.place(mood, this.pHead(v, 0.1 + (c.angry > 0 ? Math.abs(Math.sin(now * 10)) * 0.15 : 0)), 15, -100);
      }
      // 離開座位走動中的玩家：頭上掛一個小名字（座位上的名牌和工作量照樣留在座位）
      if (c.remote) {
        const away = !!live && Math.hypot(live.x - c.x, live.y - c.y) > 70;
        if (away && !v.tag) v.tag = this.el('cwname remote', '');
        if (v.tag) {
          v.tag.style.display = away ? 'block' : 'none';
          if (away) {
            const t = `${c.remote.bot ? '🤖' : '🎮'} ${c.remote.name}`;
            if (v.tag.textContent !== t) v.tag.textContent = t;
            this.place(v.tag, this.pHead(v, 0.35), -50, -100);
          }
        }
      } else if (v.tag) v.tag.style.display = 'none';
      const full = !down && (rst ? load >= TUNE.tooMuchAt
        : c.grudge >= (c.grudgeMax ?? TUNE.grudgeMax) - 1 || (c.tr?.breakAt && pile.length >= c.tr.breakAt - 1));
      v.body.position.x = full || out ? (Math.random() - 0.5) * (out ? 0.1 : 0.06) : 0;
      // 崩潰中 / 住院中：整個人垮掉、低頭
      const lean = down ? 0.35 : seated && load ? 0.12 : 0;
      v.body.rotation.x += (lean - v.body.rotation.x) * Math.min(1, dt * 6);
      if (down) v.head.rotation.x = 0.5;
      v.mats.forEach((m) => m.emissive.setHex(down ? 0x202040 : 0x000000));
      this.faceFor(v, dt, down ? 'dizzy' : full ? 'angry' : load >= (rst ? 3 : 2) ? 'sweat' : 'normal');
      const seatLive = !!c.remote && !c.remote.out && !hosp;
      v.ring.material.color.setHex(seatLive ? 0x4fc3f7 : 0xce93d8);
      v.ring.material.opacity = down ? 0.1 : isNear ? 1 : seatLive ? 0.55 + 0.35 * Math.sin(now * 4) : 0.35;
      v.ring.scale.setScalar(seatLive && !isNear ? 1 + 0.06 * Math.sin(now * 4) : 1);
      v.reams.forEach((r, i) => { r.visible = i < load; });
      v.stack.rotation.z = full ? Math.sin(now * 9) * 0.05 : 0;
      const lab = this.cwLabels[c.id];
      const gr = lab.lastElementChild;
      lab.dataset.base ??= lab.firstChild.textContent;
      const nameText = c.remote ? `${c.remote.bot ? '🤖' : '🎮'} ${c.remote.name}${c.remote.out ? ' 💀出局' : c.remote.off ? ' 📴斷線' : hosp ? ' 🏥住院中' : ''}` : lab.dataset.base;
      if (lab.firstChild.textContent !== nameText) lab.firstChild.textContent = nameText;
      lab.classList.toggle('remote', !!c.remote);
      lab.classList.toggle('near-player', !!isNear);
      lab.classList.toggle('lmid', !!rst && load >= 3 && load < TUNE.tooMuchAt);
      lab.classList.toggle('lhot', !!rst && load >= TUNE.tooMuchAt);
      gr.textContent = c.remote ? this.remoteStatus(c.remote) : this.coworkerStatus(c);
      gr.style.transform = full ? `scale(${1 + 0.12 * Math.sin(now * 16)})` : '';
      this.place(lab, this.gp(c.x, c.y + 18), -50, 0);
    }

    // 推門手勢和門板跟著同一個進度；回到辦公室才關門。
    const open = g.management.officeOccupied ? 1 : b.state === 'inside' ? b.doorProgress : 1;
    const doorTarget = -1.5 * open * open * (3 - 2 * open);
    this.doorAngle = Math.min(doorTarget, this.doorAngle + dt * 5);
    this.door.rotation.y = this.doorAngle;

    // 桌上的工作堆
    let n = g.tasks.length;
    // 下班鐘響：沒做完的工作堆一疊一疊冒煙消失；整個畫面染上黃昏色
    const bt = g.mode === 'bell' ? Math.min(1, g.bellT / TUNE.bellSeconds) : 0;
    if (g.mode === 'bell') {
      n = Math.ceil(n * (1 - Math.min(1, Math.max(0, (bt - 0.2) / 0.6))));
      this.smokeT -= dt;
      if (this.smokeT <= 0 && n > 0) {
        this.smokeT = 0.16;
        const at = this.stack.getWorldPosition(new THREE.Vector3());
        at.x += (Math.random() - 0.5) * 1.6; at.y += 1 + Math.random(); at.z += (Math.random() - 0.5) * 1.2;
        this.floatAt(at, Math.random() < 0.5 ? '💨' : '💥', 0xcfd8dc);
      }
    }
    this.reams.forEach((r, i) => { r.visible = i < n; });
    if (!this.bellTint) {
      this.bellTint = document.createElement('div');
      this.bellTint.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(ellipse at center,rgba(255,170,60,.0) 30%,rgba(255,120,40,.55) 100%)';
      this.overlay.parentElement.insertBefore(this.bellTint, this.overlay);
    }
    const tintWant = g.mode === 'bell' ? Math.min(1, bt * 3) : 0;
    this.bellTint.style.opacity = tintWant;
    this.stack.rotation.z = g.tooMuch ? Math.sin(now * 9) * 0.04 : 0;
    this.myScreen.material.color.setHex(working === 'pc' && Math.floor(now * 8) % 2 ? 0x8cf0a8 : 0x3fbf6f);
    // 電話響（有待接的電話就抖）
    const calls = g.pendingAt('phone');
    this.phone.rotation.z = calls > 0 ? Math.sin(now * 50) * 0.08 * (Math.floor(now * 2) % 2) : 0;
    this.printerLight.material.color.setHex(working === 'printer' && Math.floor(now * 10) % 2 ? 0xffee58 : 0x66bb6a);

    // 工作站
    const here = g.here();
    const pulse = 0.5 + 0.5 * Math.sin(now * 4);
    const pending = g.tasks.filter((t) => !t.mess);
    const target = g.focusTask() ?? [...pending].sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft)[0];
    const mostUrgent = [...pending].filter((t) => t.urgency > 0).sort((a, b) => b.urgency - a.urgency || a.timeLeft - b.timeLeft)[0];
    for (const [id, s] of Object.entries(STATIONS)) {
      const v = this.stationViews[id];
      const cnt = g.pendingAt(id);
      const active = here === id;
      v.fill.material.opacity = active ? 0.45 : cnt > 0 ? 0.18 + 0.2 * pulse : 0.12;
      v.ring.material.opacity = active ? 1 : 0.7;
      v.ring.scale.setScalar(active ? 1.04 : 1);
      const lab = this.labels[id];
      if (id === 'meeting') {
        const visible = cnt > 0;
        lab.hidden = !visible;
        v.fill.visible = v.ring.visible = visible;
      }
      lab.classList.toggle('near-player', active);
      const stationTasks = pending.filter((t) => TASK_TYPES[t.type].steps[t.step] === id);
      lab.classList.toggle('has-work', stationTasks.length > 0);
      lab.classList.toggle('target', !!target && TASK_TYPES[target.type].steps[target.step] === id);
      lab.classList.toggle('urgent', stationTasks.some((t) => t.urgency > 0));
      lab.classList.toggle('urgent-shake', !!mostUrgent && TASK_TYPES[mostUrgent.type].steps[mostUrgent.step] === id);
      lab.classList.toggle('urgent-fast', !!mostUrgent && mostUrgent.timeLeft / mostUrgent.deadline < 0.25);
      lab.lastElementChild.textContent = cnt > 0 ? `×${cnt}` : '';
      this.place(lab, this.gp(s.x, s.y + s.r * 0.75), -50, 0);
    }

    // 鏡頭
    const pp = P.root.position;
    let wantPos, wantTarget;
    if (g.mode === 'shiftChoice' || g.mode === 'bell' || g.mode === 'bill') {
      // 下班：鏡頭慢慢拉遠，看整間辦公室
      wantTarget = new THREE.Vector3(0, 0, 0.6);
      wantPos = new THREE.Vector3(0, 40, 30);
    } else if (this.camMode === 1) {
      wantTarget = new THREE.Vector3(pp.x, 0.8, pp.z);
      wantPos = new THREE.Vector3(pp.x, 12, pp.z + 10);
    } else {
      // 全景跟隨人物平移，讓人物走到辦公室邊緣時仍靠近畫面中央。
      const followX = pp.x * 0.55;
      const followZ = pp.z * (pp.z < 0 ? 0.70 : 0.50);
      wantTarget = new THREE.Vector3(followX, 0, 0.6 + followZ);
      wantPos = new THREE.Vector3(followX, 26, 19 + followZ);
    }
    const k = Math.min(1, dt * 4);
    this.camPos.lerp(wantPos, k);
    this.camTarget.lerp(wantTarget, k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * 0.35;
      this.camera.position.y += (Math.random() - 0.5) * 0.35;
    }
    this.camera.lookAt(this.camTarget);
    const layoutAspect = this.SW / H;
    if (this.camera.aspect !== layoutAspect) {
      this.camera.aspect = layoutAspect;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();

    // 壓力 / 疲勞打光：壓力越高越紅，體力越低越暗
    const heat = Math.min(1, Math.max(Math.max(0, g.load - 0.4) * 0.9, Math.max(0, g.stress / g.stressMax - 0.5) * 2));
    const tired = Math.max(0, (0.35 - g.staminaRatio) / 0.35);
    this.updateDaylight(g.minutes, dt);
    const sky = this.sky;
    this.hemi.color.setHex(sky.hemi).lerp(_heatRed, heat * (0.45 + 0.15 * Math.sin(now * (4 + heat * 8))));
    this.sun.intensity = sky.sunI * 0.92 * (1 - tired * 0.55);
    this.hemi.intensity = sky.hemiI * 1.45 * (1 - tired * 0.5);

    this.debugGroup.visible = this.debug;
    // 行事曆、主選單是整張不透明的畫面：底下的 3D（約 600 個 draw call ＋ 陰影）不用畫，手機少發燙
    const covered = this.menuCovers || this.mapEl.style.display === 'block';
    if (!covered) this.renderer.render(this.scene, this.camera);

    // ----- 投影到 3D 的 DOM -----
    this.catLabel.hidden = !visual || !g.canPetCat();
    if (!this.catLabel.hidden) {
      this.catLabel.textContent = cat.state === 'pet' ? '橘丸呼嚕中 ♥' : '橘丸 · 按住工作鍵撫摸';
      this.place(this.catLabel, this.gp(cat.x, cat.y, 1.1));
    }
    const head = this.pHead(P, 0.25);
    this.pocketProp.hidden = !g.pocketActive;
    if (g.pocketActive) {
      const propIcon = this.pocketProp.firstElementChild;
      const src = `assets/ui/shop/${g.pocket}.svg`;
      if (propIcon.getAttribute('src') !== src) propIcon.setAttribute('src', src);
      this.place(this.pocketProp, this.pHead(P, -0.55), 0, -50);
    }
    this.drawStatChanges(dt, head);
    this.workGames.drawWorkGame(dt, head);
    this.drawMeeting(head);
    this.drawManagementPractice(head);
    const m = g.meter;
    this.meterEl.style.display = m ? 'block' : 'none';
    if (m) {
      const t = g.tasks.find((x) => x.id === m.taskId);
      const { z0, z1, p0, p1 } = g.meterZones(m);
      const mp = this.meterParts;
      mp.bg.classList.toggle('locked', m.lock > 0);
      mp.zone.style.left = `${z0 * 100}%`; mp.zone.style.width = `${(z1 - z0) * 100}%`;
      mp.perf.style.left = `${p0 * 100}%`; mp.perf.style.width = `${(p1 - p0) * 100}%`;
      mp.needle.style.left = `${m.pos * 100}%`;
      const need = t ? g.needHits(t) : 0;
      if (mp.pips.childElementCount !== need) mp.pips.innerHTML = '<span></span>'.repeat(need);
      [...mp.pips.children].forEach((sp, i) => sp.classList.toggle('on', t && i < t.progress));
      this.place(this.meterEl, head);
    }
    const atCoffee = here === 'coffee' && g.mode === 'play' && g.started && !g.hogAt(here);
    const showRecoveryBar = atCoffee || working === 'cooler';
    this.holdEl.style.display = showRecoveryBar ? 'block' : 'none';
    if (showRecoveryBar) {
      const elapsed = now - (this.coffeeServedAt ?? -Infinity);
      const fill = atCoffee && elapsed < 0.5 ? Math.min(1, elapsed / 0.08) : 0;
      const bar = this.holdEl.firstElementChild;
      bar.style.width = atCoffee ? `${fill * 100}%` : '100%';
      bar.style.background = atCoffee ? '#ffcc80' : '#90caf9';
      this.place(this.holdEl, head);
    }
    const showQ = !!here && !g.minigame && !g.workLocked && g.candidatesAt(here).length > 1;
    this.qHint.style.display = showQ ? 'block' : 'none';
    if (showQ) this.place(this.qHint, head, -50, -100, m ? -62 : -22);

    // 老闆頭上的符號：要出來交代工作前 ❗📄 跳動；出門途中 📄
    const warn = b.state === 'inside' && b.warned;
    const coming = warn || b.state === 'out';
    this.doorWarn.style.display = coming ? 'block' : 'none';
    if (coming) {
      this.doorWarn.textContent = warn ? '❗📄' : '📄';
      this.place(this.doorWarn, this.pHead(this.boss, 0.5 + Math.abs(Math.sin(now * 8)) * 0.25));
    }

    // 同事占著你站的工作站：提示推開他
    const hog = here && !g.minigame && g.started && !g.over ? g.hogAt(here) : null;
    this.passHint.style.display = hog ? 'block' : 'none';
    if (hog) {
      const key = COARSE.matches ? '按「工作」' : '空白鍵';
      this.passHint.classList.remove('remote');
      this.passHint.textContent = `💢 ${hog.name}在用！${key} 推開他`;
      this.place(this.passHint, head, -50, -100, -6);
    }

    for (const c of [P, B, ...Object.values(this.coworkerViews)]) {
      if (!c.bubble) continue;
      c.bubbleLife -= dt;
      if (c.bubbleLife <= 0 || !c.root.visible) { c.bubble.remove(); c.bubble = null; continue; }
      this.place(c.bubble, this.pHead(c, 0.3), -50, -100, c === P && (m || showRecoveryBar) ? -60 : -10);
    }

    for (const f of [...this.floats]) {
      f.life -= dt;
      f.dy -= 50 * dt;
      f.e.style.opacity = Math.min(1, f.life * 2);
      if (f.v) this.place(f.e, f.v, -50, -50, f.dy);
      else f.e.style.transform = `translate(${f.sx}px, ${f.sy + f.dy}px) translate(-50%, -50%)`;
      if (f.life <= 0) { f.e.remove(); this.floats.splice(this.floats.indexOf(f), 1); }
    }

    // 手上有爛攤子：頭上冒黑煙（下面那段原本的寫法保留；新的煙霧都走 puff()）
    this.messSmokeT = (this.messSmokeT ?? 0) - dt;
    if (g.started && !g.over && this.messSmokeT <= 0 && g.tasks.some((t) => t.mess)) {
      this.messSmokeT = 0.1;
      const v = this.pHead(P, 0.1);
      v.x += (Math.random() - 0.5) * 0.4;
      const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: Math.random() < 0.3 ? 0xff7043 : 0x4a4a4a, transparent: true }));
      m.scale.setScalar(0.18 + Math.random() * 0.14);
      m.position.copy(v);
      m.userData = { vx: (Math.random() - 0.5) * 0.6, vz: (Math.random() - 0.5) * 0.6, vy: 2.2, life: 0.9, spin: 2, smoke: true };
      this.scene.add(m);
      this.particles.push(m);
    }

    // 粒子
    for (const q of [...this.particles]) {
      const u = q.userData;
      u.life -= dt;
      if (u.life <= 0) { this.scene.remove(q); q.material.dispose(); this.particles.splice(this.particles.indexOf(q), 1); continue; }
      if (u.smoke) { u.vy *= 1 - dt; q.scale.multiplyScalar(1 + dt * 1.2); } else u.vy -= 14 * dt;
      q.position.x += u.vx * dt; q.position.y = Math.max(0.03, q.position.y + u.vy * dt); q.position.z += u.vz * dt;
      if (q.position.y <= 0.03) { u.vx *= 0.8; u.vz *= 0.8; }
      q.rotation.x += u.spin * dt; q.rotation.y += u.spin * 0.5 * dt;
      q.material.opacity = Math.min(1, u.life * 2);
    }

    this.updateTutor(dt);
    this.updateSpectate();
    this.updateFlyers(dt);
    this.drawIncoming();
    // HUD
    const practice = g.practiceRank !== null;
    if (g.overtime && g.mode === 'play') {
      const remaining = Math.max(0, Math.ceil(TUNE.daySeconds + TUNE.overtimeSeconds - g.time));
      this.hud.clock.textContent = `加班 ${remaining} 秒`;
    } else this.hud.clock.textContent = practice ? '職位試玩' : `${g.dayName} ${g.clock()}`;
    const low = g.staminaRatio <= 0.25;
    this.drawHudMeter(this.hud.stamina, g.staminaRatio * 100, { danger: low || this.drainFlash > 0, color: low ? 0xef5350 : 0x4fc3f7 });
    this.hud.staminaNum.textContent = `${Math.ceil(g.stamina)}/${g.staminaMax}`;
    this.drawHudMeter(this.hud.stress, g.stress / g.stressMax * 100, { danger: g.stress >= g.stressMax * 0.75, color: 0xef5350 });
    this.hud.stressNum.textContent = `${Math.round(g.stress)}/${g.stressMax}`;
    this.hud.buff.textContent = this.slotSummary();
    this.hud.drain.textContent = practice ? '' : g.mode === 'hospital' ? '🏥 住院休養中，明天回來上班'
      : low ? '🚑 體力快沒了！去茶水間'
      : g.player.running ? `🏃 跑步中 體力 -${TUNE.runStamina}/秒`
      : g.player.winded ? '😮‍💨 喘不過氣，跑不動'
      : `每 ${TUNE.stressTick} 秒 體力 -${g.drainPerTick.toFixed(1)}　${COARSE.matches ? '搖桿推到底跑步' : 'Shift 跑步'}`;
    this.hud.drain.style.color = g.drainPerTick - TUNE.baseDrain >= TUNE.stressDrainMax * 0.6 || low ? '#ff8a80' : '#c9cbd6';
    const next = g.practiceRank === null ? g.nextRank : null, cur = RANKS[g.rank];
    // 下一個職級的升職橫幅先在背景載好，升職那一刻才不會空白
    if (next && this.promoPreloaded !== next.name && PROMOTION_ART[next.name]) { this.promoPreloaded = next.name; new Image().src = promotionSrc(PROMOTION_ART[next.name]); }
    this.hud.rank.textContent = g.rankName;
    this.hud.kpiNum.textContent = next ? `${g.kpi}/${next.kpi}` : String(g.kpi);
    this.drawHudMeter(this.hud.kpi, next ? Math.min(100, (g.kpi - cur.kpi) / (next.kpi - cur.kpi) * 100) : 100, { color: 0xffd54f });
    // 今日業績（有目標時顯示目標）＋ 錢包；職級條仍看累積 KPI
    this.hud.kpiText.textContent = (g.quota ? `今日 ${g.kpiDay}/${g.quota}${g.kpiDay >= g.quota ? ' ✅' : ''}` : `今日 +${g.kpiDay}`) + `　💰${g.wallet}`;
    this.hud.kpiText.style.color = g.quota && g.kpiDay < g.quota && g.time > TUNE.daySeconds * 0.7 ? '#ff8a80' : '#c9cbd6';
    if (this.net) this.updateNetPanel();

    // 連擊
    const showCombo = g.mode === 'play' && g.combo >= 1 && g.lastType != null;
    this.comboEl.style.display = showCombo ? 'block' : 'none';
    if (showCombo) {
      const sameType = g.tasks.find(t => !t.mess && t.type === g.lastType);
      const anchor = this.comboSlots?.get(g.lastType);
      const queue = this.queueRect();
      const width = anchor?.width ?? 184;
      const localX = (anchor?.x ?? 0) - this.queueScroll;
      // A cleared category uses a labelled spot below the queue; never covers another card.
      this.comboEl.style.left = `${queue.left + Math.max(0, Math.min(queue.w - width, localX))}px`;
      this.comboEl.style.top = `${queue.top + (sameType ? 14 + 72 + (anchor?.y ?? 0) : queue.h) + 24}px`;
      this.comboEl.style.width = `${width}px`;
      this.comboEl.style.visibility = sameType && (localX < 0 || localX + width > queue.w) ? 'hidden' : 'visible';
      this.comboEl.title = `上一份：${TASK_TYPES[g.lastType].name}；完成不同種類的工作才增加連擊。倍率同時提升 KPI 與完成減壓。`;
      const mult = g.comboMult;
      if (!this.comboNumber) {
        this.comboNumber = document.createElement('strong');
        const label = document.createElement('span');
        label.textContent = 'COMBO';
        this.comboText.replaceChildren(this.comboNumber, label);
      }
      this.comboNumber.textContent = g.combo;
      this.comboText.style.color = hex(mult >= 3 ? 0xffa075 : mult >= 2 ? 0xffbd51 : 0xffdf67);
      this.comboSub.textContent = sameType ? `×${mult}` : `${TASK_TYPES[g.lastType].name} ×${mult}`;
      this.comboPop = Math.max(0, (this.comboPop ?? 0) - dt);
      this.comboText.style.transform = `scale(${1 + this.comboPop * 1.5})`;
    }

    // 橫幅
    if (this.bannerLife > 0) {
      this.bannerLife -= dt;
      this.bannerEl.style.opacity = Math.min(1, this.bannerLife * 2);
    } else this.bannerEl.style.opacity = 0;

    // 暗角 + TOO MUCH
    const beat = 0.75 + 0.25 * Math.sin(now * (4 + heat * 8));
    // 高壓：紅色暗角至少亮到 0.35 並跟著心跳閃，讓玩家知道腳步變慢了
    this.redV.style.opacity = Math.max(heat, !practice && g.stressRatio >= TUNE.stressHighAt && g.started && !g.over ? 0.35 : 0) * beat;
    this.darkV.style.opacity = tired * (0.7 + 0.3 * Math.sin(now * 3));
    if (g.tooMuch && g.started && !g.over) {
      this.tooMuchPop = Math.max(0, (this.tooMuchPop ?? 0) - dt);
      // Enter from the left once, then brake and hold the warning.
      this.tooMuchEl.classList.add('is-overloaded');
      this.tooMuchEl.style.opacity = 0.9 + 0.1 * Math.sin(now * 4);
      this.ticketsEl.style.transform = `translate(${(Math.random() - 0.5) * 4}px, ${(Math.random() - 0.5) * 4}px)`;
    } else {
      this.tooMuchEl.classList.remove('is-overloaded');
      this.tooMuchEl.style.opacity = Math.max(0, (+this.tooMuchEl.style.opacity || 0) - dt * 3);
      this.ticketsEl.style.transform = '';
    }
    this.syncTickets(dt);
  }
}
