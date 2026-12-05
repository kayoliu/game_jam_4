import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cream = 0xefdcb5, mint = 0x8bb9ac, dark = 0x38565a, wood = 0xd69b61;
const materials = new Map();
function surface(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  return materials.get(color);
}
function part(group, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, typeof color === 'number' ? surface(color) : color);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.noOutline = true;
  group.add(mesh);
  return mesh;
}
function block(g, color, x,y,z, w,h,d, radius=.07) {
  return part(g, new RoundedBoxGeometry(w,h,d,1,Math.min(radius,w/2,h/2,d/2)),color,x,y,z);
}
function drum(g,color,x,y,z,top,bottom,height) {
  return part(g,new THREE.CylinderGeometry(top,bottom,height,20),color,x,y,z);
}
function pilot(g,x,y,z) {
  return drum(g,new THREE.MeshBasicMaterial({color:0x66bb6a}),x,y,z,.10,.10,.035);
}
export function buildCopier(g) {
  block(g,dark,0,.095,0,3.83,.19,2.36);
  block(g,cream,0,.62,0,4.08,1.04,2.52,.16);
  block(g,mint,0,1.14,0,4.14,.25,2.56,.12);
  block(g,dark,-.53,1.275,-.10,2.37,.10,1.84);
  block(g,0xd0dbce,-.53,1.38,-.15,2.31,.17,1.73);
  block(g,0xf9f3de,-.55,1.49,-.10,1.31,.05,.90,.02);
  block(g,dark,1.33,1.29,-.13,.81,.11,1.54);
  block(g,0x91c9c4,1.33,1.355,-.39,.62,.035,.61,.02);
  for(const y of [.38,.72]) {
    block(g,0xd8c7a9,0,y,1.24,3.54,.25,.085);
    block(g,dark,0,y+.035,1.29,.75,.055,.035,.02);
  }
  return pilot(g,1.38,1.36,.31);
}
export function buildCooler(g) {
  block(g,mint,0,.10,0,1.39,.20,1.27);
  block(g,cream,0,.81,0,1.46,1.30,1.32,.14);
  block(g,dark,0,.84,.65,.99,.74,.06);
  block(g,mint,0,.52,.67,1.10,.085,.16);
  for (const [x,color] of [[-.24,0x639aca],[.24,0xcd7963]]) {
    block(g,color,x,1.10,.72,.23,.14,.18,.06);
  }
  drum(g,mint,0,1.44,0,.51,.58,.14);
  drum(g,0x66aebc,0,1.57,0,.53,.34,.18);
  const jug=drum(g,0x78becd,0,1.94,0,.535,.535,.60);
  for (const y of [1.71,2.13]) drum(g,0x95d2d9,0,y,0,.55,.55,.065);
  drum(g,0xa1d7db,0,2.28,0,.43,.535,.10);
  return jug;
}
function cup(g,x,y,z) {
  drum(g,cream,x,y+.14,z,.16,.125,.28);
  drum(g,0x694536,x,y+.283,z,.126,.126,.01);
  const handle=part(g,new THREE.TorusGeometry(.084,.026,7,14),cream,x+.149,y+.15,z);
  handle.rotation.z=.14;
}
export function buildCoffeeBar(g) {
  block(g,mint,0,.10,0,3.30,.20,3.18);
  block(g,0xc39166,0,.57,0,3.52,.90,3.46,.13);
  block(g,wood,0,1.04,0,3.72,.15,3.68);
  for(const x of [-.86,.86]){
    block(g,cream,x,.58,1.735,1.63,.74,.07);
    block(g,mint,x,.75,1.79,.41,.075,.07);
  }
  // Open espresso-machine bay with a cup directly beneath the brew head.
  block(g,dark,.65,1.19,-.40,1.48,.14,1.44);
  block(g,0x915f4e,.65,1.70,-.93,1.44,1.04,.39,.13);
  block(g,0xb16d54,.65,2.10,-.50,1.53,.40,1.25,.16);
  drum(g,dark,.65,1.89,-.08,.19,.14,.14);
  cup(g,.65,1.26,-.08);
  for(const z of [-.72,.02,.78]) cup(g,-.91,1.115,z);
  return pilot(g,1.13,2.314,-.17);
}
