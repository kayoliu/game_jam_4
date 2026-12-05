// 外部 3D 模型（.glb）載入：讀 assets/models/models.json，有列的就換掉方塊版，沒列或載入失敗就留方塊。
// 設定檔格式見 assets/models/README.md。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './assets/models/';
const loader = new GLTFLoader();
const cache = new Map();

export async function loadManifest() {
  try {
    const res = await fetch(BASE + 'models.json', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn('[models] models.json 讀取失敗', e);
    return null;
  }
}

function loadGltf(file) {
  const url = /^(https?:)?\/\//.test(file) ? file : BASE + file;
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).catch((e) => {
      console.warn(`[models] 載入失敗：${url}`, e);
      return null;
    }));
  }
  return cache.get(url);
}

// 複製一份模型，縮放到指定高度（或倍率），腳底貼地、水平置中。
// spec: { file, height?, scale?, rot?（度，修正模型朝向）, y? }
export async function instance(spec, defaultHeight) {
  const gltf = await loadGltf(spec.file);
  if (!gltf) return null;
  const obj = SkeletonUtils.clone(gltf.scene);
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      // 每個實例自己的材質，才能各自變色（角色壓力閃爍）
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    }
  });
  const holder = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = THREE.MathUtils.degToRad(spec.rot ?? 0);
  inner.add(obj);
  holder.add(inner);

  holder.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(holder);
  const size = bb.getSize(new THREE.Vector3());
  const h = spec.height ?? defaultHeight;
  const s = spec.scale ?? (h && size.y > 0 ? h / size.y : 1);
  obj.scale.multiplyScalar(s);
  holder.updateMatrixWorld(true);
  bb.setFromObject(holder);
  const c = bb.getCenter(new THREE.Vector3());
  // inner 只有旋轉，直接在 holder 座標裡平移它：水平置中、腳底貼地
  inner.position.set(-c.x, -bb.min.y, -c.z);
  holder.position.y = spec.y ?? 0;
  return { object: holder, animations: gltf.animations };
}

function hideBoxes(group) {
  group.traverse((o) => { if (o.isMesh && !o.userData.keep) o.visible = false; });
}

// ---------- 角色 ----------
// 動畫名稱對照：用名字裡的關鍵字找（不分大小寫），也可以在 models.json 用 anims 指定
const ANIM_KEYS = {
  idle: ['idle', 'stand'],
  walk: ['walk', 'run'],
  work: ['type', 'typing', 'work', 'punch'],
  drink: ['drink', 'yes', 'wave'],
  down: ['death', 'die', 'sad', 'sit'],
};

function pickClip(clips, state, override) {
  if (override?.[state]) return clips.find((c) => c.name === override[state]) ?? null;
  const keys = ANIM_KEYS[state];
  return clips.find((c) => keys.some((k) => c.name.toLowerCase().includes(k))) ?? null;
}

// c = makeChar() 回傳的角色物件。成功時換成模型並回傳 true。
export async function attachCharacter(c, spec) {
  const inst = await instance(spec, 2.45);
  if (!inst) return false;
  hideBoxes(c.body);
  c.body.add(inst.object);
  c.model = inst.object;
  // 換掉要閃色的材質清單（只留有 emissive 的）
  const mats = [];
  inst.object.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (m.emissive) mats.push(m);
  });
  c.mats = mats;
  if (inst.animations.length) {
    c.mixer = new THREE.AnimationMixer(inst.object);
    c.actions = {};
    for (const st of Object.keys(ANIM_KEYS)) {
      const clip = pickClip(inst.animations, st, spec.anims);
      if (clip) c.actions[st] = c.mixer.clipAction(clip);
    }
    if (c.actions.down) { c.actions.down.setLoop(THREE.LoopOnce); c.actions.down.clampWhenFinished = true; }
    c.animState = null;
    // 移動速度（單位/秒）達到這個值時，走路/跑步動畫用原速播放
    c.runSpeed = spec.runSpeed ?? 5.5;
    setCharAnim(c, 'idle');
  }
  return true;
}

// 換動畫狀態（交叉淡入）；模型沒有那個動畫就退回 idle
export function setCharAnim(c, state) {
  if (!c.mixer) return;
  const next = c.actions[state] ? state : 'idle';
  if (next === c.animState) return;
  const from = c.actions[c.animState];
  const to = c.actions[next];
  c.animState = next;
  if (!to) return;
  to.reset().fadeIn(0.2).play();
  if (from && from !== to) from.fadeOut(0.2);
}

// ---------- 道具 ----------
// 把一組方塊家具換成模型（plant / chair / trash 這類用 group 蓋的）
export async function replaceProp(group, spec, defaultHeight) {
  const inst = await instance(spec, defaultHeight);
  if (!inst) return false;
  // group 本身可能被縮放（盆栽），模型高度以未縮放為準
  hideBoxes(group);
  group.add(inst.object);
  return true;
}
