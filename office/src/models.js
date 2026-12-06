// 外部 3D 模型（.glb）載入：讀 assets/models/models.json，有列的就換掉方塊版，沒列或載入失敗就留方塊。
// 設定檔格式見 assets/models/README.md。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { quality } from './quality.js';

const BASE = './assets/models/';
const loader = new GLTFLoader();
const cache = new Map();
// 動畫檔（Mixamo FBX）裡會寫到原始貼圖檔名，但我們只拿動畫、貼圖檔也沒放進專案 → 會多一筆 404。
// 這裡把 FBX 想載的圖片一律換成 1x1 的空圖，不發請求。
const fbxManager = new THREE.LoadingManager();
fbxManager.setURLModifier((url) => (/\.(jpe?g|png|tga|bmp|tiff?|gif|webp)(\?|$)/i.test(url)
  ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
  : url));
const fbxLoader = new FBXLoader(fbxManager);
const fbxCache = new Map();
// 載入進度（給開場載入畫面用）：total = 已經要求的檔案數，done = 載完（或失敗）的數量
export const loadProgress = { total: 0, done: 0, onChange: null };
function track(p) {
  loadProgress.total++;
  loadProgress.onChange?.();
  return p.finally(() => { loadProgress.done++; loadProgress.onChange?.(); });
}

// 單獨的動畫檔（Mixamo FBX）：只拿動畫，模型本身不用
function loadFbx(file) {
  const url = /^(https?:)?\/\//.test(file) ? file : BASE + file;
  if (!fbxCache.has(url)) {
    fbxCache.set(url, track(fbxLoader.loadAsync(url).catch((e) => {
      console.warn(`[models] 動畫載入失敗：${url}`, e);
      return null;
    })));
  }
  return fbxCache.get(url);
}

// 把 FBX 動畫套到角色的骨架上（同一套 Mixamo 骨頭名稱）：
// - 只留角色身上有的骨頭，縮放軌道不要
// - 兩邊 Hips 上層的座標系可能不同（有的檔案多一層旋轉 / 縮放的 Armature），
//   Hips 的旋轉和位移先換到角色那邊的座標系
// - Hips 位移只留垂直方向（坐下、走路起伏），水平固定在原地（移動交給遊戲）
function relMatrix(obj, root) {
  root.updateMatrixWorld(true);
  return new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(obj.matrixWorld);
}
function fitClip(fbx, model, name) {
  const src = fbx.animations[0];
  if (!src) return null;
  const hipsName = src.tracks.find((t) => /Hips\.(position|quaternion)$/.test(t.name))?.name.split('.')[0];
  const mH = hipsName && model.getObjectByName(hipsName);
  const fH = hipsName && fbx.getObjectByName(hipsName);
  let conv = null;
  if (mH && fH) {
    const mP = relMatrix(mH.parent, model), fP = relMatrix(fH.parent, fbx);
    const mq = new THREE.Quaternion(), fq = new THREE.Quaternion(), tmp = new THREE.Vector3();
    mP.decompose(tmp, mq, new THREE.Vector3());
    fP.decompose(tmp, fq, new THREE.Vector3());
    const mRest = new THREE.Vector3().setFromMatrixPosition(relMatrix(mH, model));
    const fRest = new THREE.Vector3().setFromMatrixPosition(relMatrix(fH, fbx));
    conv = {
      q: mq.clone().invert().multiply(fq), // Hips 父層：FBX → 角色
      fP, mPInv: mP.clone().invert(), mRest, fRest,
      k: fRest.y ? mRest.y / fRest.y : 1,    // 身高比例（以 Hips 離地高度換算）
    };
  }
  const tracks = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const t of src.tracks) {
    const [node, prop] = t.name.split('.');
    if (!model.getObjectByName(node) || prop === 'scale') continue;
    if (node !== hipsName || !conv) { if (prop !== 'position') tracks.push(t.clone()); continue; }
    const tr = t.clone();
    if (prop === 'quaternion') {
      for (let i = 0; i < tr.values.length; i += 4) {
        q.fromArray(tr.values, i).premultiply(conv.q).toArray(tr.values, i);
      }
    } else if (prop === 'position') {
      for (let i = 0; i < tr.values.length; i += 3) {
        v.fromArray(tr.values, i).applyMatrix4(conv.fP); // FBX 根座標
        const dy = (v.y - conv.fRest.y) * conv.k;
        v.set(conv.mRest.x, conv.mRest.y + dy, conv.mRest.z).applyMatrix4(conv.mPInv);
        v.toArray(tr.values, i);
      }
    } else continue;
    tracks.push(tr);
  }
  return new THREE.AnimationClip(name, src.duration, tracks);
}

// 先把動畫檔排進去下載（不用等角色模型載完才一個一個要），進度條的總數也才會一開始就對
export function preloadAnims(spec) {
  for (const file of Object.values(spec?.animFiles ?? {})) loadFbx(file);
}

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

// 貼圖太大就縮小（quality.maxTexture）：角色原檔是 4096×4096，畫面上角色才幾十像素高，
// 四張就吃掉 300MB 以上顯示記憶體 → iPhone 會整個畫面黑掉（WebGL context lost）、過燙、圖片消失。
// 同一個模型的所有實例共用同一張貼圖，所以載入後縮一次就好。
function shrinkTextures(gltf) {
  const max = quality.maxTexture;
  if (!max) return;
  const seen = new Set();
  gltf.scene.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      for (const k in m) {
        const t = m[k];
        if (!t?.isTexture || seen.has(t.source)) continue;
        seen.add(t.source);
        const img = t.image;
        const w = img?.width ?? 0, h = img?.height ?? 0;
        if (Math.max(w, h) <= max) continue;
        const s = max / Math.max(w, h);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * s));
        cv.height = Math.max(1, Math.round(h * s));
        const ctx = cv.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        t.image = cv;
        t.needsUpdate = true;
        img.close?.(); // ImageBitmap：馬上還記憶體
      }
    }
  });
}

// 一次只解一個模型：四張 4096 貼圖同時解碼，手機記憶體瞬間就滿
let loadChain = Promise.resolve();
function loadGltf(file) {
  const url = /^(https?:)?\/\//.test(file) ? file : BASE + file;
  if (!cache.has(url)) {
    const p = loadChain.then(() => loader.loadAsync(url)).then((gltf) => { shrinkTextures(gltf); return gltf; }).catch((e) => {
      console.warn(`[models] 載入失敗：${url}`, e);
      return null;
    });
    loadChain = p;
    cache.set(url, track(p));
  }
  return cache.get(url);
}

// 複製一份模型，縮放到指定高度（或倍率），腳底貼地、水平置中。
// spec: { file, height?, scale?, rot?（度，修正模型朝向）, y? }
export async function instance(spec, defaultHeight, { character = false } = {}) {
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
  if (!character) limitFurnitureShadows(holder);
  return { object: holder, animations: gltf.animations };
}

// 只在建場或載入家具時判斷。用縮放後的包圍盒體積，旋轉不會改變篩選結果。
export function limitFurnitureShadows(root) {
  root.updateWorldMatrix(true, true);
  const size = new THREE.Vector3();
  root.traverse(mesh => {
    if (!mesh.isMesh || !mesh.castShadow) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    geometry.boundingBox.getSize(size);
    const volume = size.x * size.y * size.z * Math.abs(mesh.matrixWorld.determinant());
    if (volume < 0.20) mesh.castShadow = false;
  });
}

function hideBoxes(group) {
  group.traverse((o) => { if (o.isMesh && !o.userData.keep) o.visible = false; });
}

// ---------- 角色 ----------
// 動畫名稱對照：用名字裡的關鍵字找（不分大小寫），也可以在 models.json 用 anims 指定
const ANIM_KEYS = {
  pet: ['petting animal'],
  idle: ['idle', 'stand'],
  walk: ['walk'],
  run: ['run', 'sprint'],
  work: ['type', 'typing', 'work', 'punch', 'piano'],
  phone: ['phone', 'call', 'talk'],
  drink: ['drink', 'yes', 'wave'],
  down: ['death', 'die', 'sad', 'sit'],
  look: ['look around'],
  throw: ['throw'],
  point: ['point'],
  angry: ['angry'],
  door: ['open door'],
};

function pickClip(clips, state, override) {
  if (override?.[state]) return clips.find((c) => c.name === override[state]) ?? null;
  const keys = ANIM_KEYS[state];
  return clips.find((c) => keys.some((k) => c.name.toLowerCase().includes(k))) ?? null;
}

// c = makeChar() 回傳的角色物件。成功時換成模型並回傳 true。
export async function attachCharacter(c, spec) {
  const inst = await instance(spec, 2.45, { character: true });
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
  // animFiles：另外的動畫檔（FBX），{ 狀態: 檔名 }，優先於模型內建的同名狀態
  const extra = {};
  for (const [st, file] of Object.entries(spec.animFiles ?? {})) {
    const fbx = await loadFbx(file);
    // 對照用的是模型本身（holder → inner → 模型），不含朝向修正和縮放
    const clip = fbx && fitClip(fbx, inst.object.children[0].children[0], st);
    if (clip) extra[st] = clip;
  }
  if (inst.animations.length || Object.keys(extra).length) {
    c.mixer = new THREE.AnimationMixer(inst.object);
    c.actions = {};
    for (const st of Object.keys(ANIM_KEYS)) {
      const clip = extra[st] ?? pickClip(inst.animations, st, spec.anims);
      if (clip) c.actions[st] = c.mixer.clipAction(clip);
    }
    for (const st of ['down', 'throw', 'point', 'door']) {
      if (c.actions[st]) { c.actions[st].setLoop(THREE.LoopOnce); c.actions[st].clampWhenFinished = true; }
    }
    c.animState = null;
    // 移動速度（單位/秒）達到這個值時，走路 / 跑步動畫用原速播放
    c.walkSpeed = spec.walkSpeed ?? 3.5;
    c.runSpeed = spec.runSpeed ?? 5.5;
    setCharAnim(c, 'idle');
  }
  return true;
}

// 換動畫狀態（交叉淡入）；模型沒有那個動畫就退回 idle
export function setCharAnim(c, state) {
  if (!c.mixer) return;
  // 沒有這個動畫就找相近的：走 ↔ 跑、講電話 → 做事
  const near = { walk: 'run', run: 'walk', phone: 'work' }[state];
  const next = c.actions[state] ? state : c.actions[near] ? near : 'idle';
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
