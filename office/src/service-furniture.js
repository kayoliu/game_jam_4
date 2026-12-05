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

export function buildFileCabinet(g, tabColor) {
  block(g, dark, 0,.08,0, 1.42,.16,1.44);
  block(g, mint, 0,1.10,0, 1.58,2.00,1.59,.13);
  for (const y of [.40,.87,1.34,1.81]) {
    block(g, cream, 0,y,.76, 1.40,.43,.12);
    block(g, dark, 0,y+.06,.85, .47,.085,.09,.04);
    block(g, tabColor, -.49,y+.06,.834, .16,.11,.025,.012);
  }
}

export function buildSupplyShelf(g, width, folders) {
  for (const x of [-1,1]) {
    block(g, cream, x*(width/2-.09),.51,0, .18,1.02,1.63);
  }
  for (const y of [.10,.53,.97]) {
    block(g, wood, 0,y,0, width,.12,1.72,.055);
  }
  block(g, mint, 0,.75,-.74, width-.32,.42,.10);
  block(g, dark, 0,.66,.20, width-.62,.13,.89);
  if (folders) {
    [mint, 0xc67f69, 0x889eb8].forEach((color,i) => {
      const x=(i-1)*.41;
      block(g, color, x,1.38,0, .35,.70,.89);
      block(g, cream, x,1.47,.449, .21,.16,.025,.01);
    });
  } else {
    block(g, mint, 0,1.085,0, 1.47,.11,1.15);
    for (let i=0;i<3;i++) {
      block(g, i===1 ? 0xe4d6ba : 0xffefd6, i*.025,1.17+i*.065,0, 1.22,.065,.96,.02);
    }
  }
}

export function buildTelephoneDesk(g) {
  // Anchor at the back left corner of the original L-shaped footprint.
  block(g, wood, 2.56,.94,.90, 5.12,.12,1.80);
  block(g, wood, .925,.94,3.04, 1.85,.12,2.50);
  block(g, cream, .91,.46,2.10, 1.60,.92,3.83,.11);
  block(g, cream, 4.88,.46,.94, .22,.92,1.52);
  block(g, mint, .91,.71,4.02, .56,.10,.08);
  block(g, 0xf8ead3, 3.46,1.06,.85, .86,.12,1.08);
  block(g, 0x879eaa, .90,1.045,3.14, .82,.09,.96);
  const phone = new THREE.Group();
  phone.name = 'DeskPhone';
  phone.position.set(1.25,1,.80);
  g.add(phone);
  const coral = 0xc57462;
  block(phone, coral, 0,.13,0, 1.17,.26,.90,.12);
  block(phone, dark, 0,.30,-.20, 1.12,.15,.23,.075);
  for (const x of [-.48,.48]) block(phone, dark, x,.29,-.19, .27,.23,.37,.11);
  const dial=drum(phone,cream,0,.274,.15,.25,.25,.036);
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    drum(phone,dark,.17*Math.cos(angle),dial.position.y+.022,.15+.17*Math.sin(angle),.028,.028,.012);
  }
  return phone;
}

export function buildOfficeChair(g, executive = false) {
  const fabric = executive ? 0x394d68 : 0x839eb3;
  const trim = executive ? 0xb49463 : 0x547080;
  drum(g, dark, 0,.31,0, .085,.10,.43);
  for (let i=0; i<5; i++) {
    const a=i*Math.PI*2/5;
    const spoke=block(g, trim, .20*Math.sin(a),.13,.20*Math.cos(a), .09,.08,.44,.035);
    spoke.rotation.y=a;
    const wheel=drum(g, dark, .37*Math.sin(a),.08,.37*Math.cos(a), .078,.078,.09);
    wheel.rotation.z=Math.PI/2;
    wheel.rotation.y=a;
  }
  block(g, fabric, 0,.59,0, .92,.20,.83,.098);
  block(g, trim, 0,.84,-.34, .18,.53,.10);
  const height=executive ? 1.05 : .77;
  const back=block(g, fabric, 0,.80+height/2,-.38, .90,height,.22,.109);
  back.rotation.x=-.07;
  for (const x of [-.45,.45]) {
    block(g, trim, x,.74,-.08, .075,.26,.10);
    block(g, fabric, x,.87,-.05, .12,.09,.54,.045);
  }
}

export function buildPlanter(g) {
  drum(g, 0xc9825d, 0,.31,0, .42,.31,.60);
  drum(g, 0xe3a27c, 0,.59,0, .45,.44,.12);
  drum(g, 0x644938, 0,.653,0, .39,.39,.015);
  drum(g, 0x568259, 0,1.01,0, .035,.056,.73);
  const leafShape=new THREE.SphereGeometry(1,10,8);
  for (let i=0; i<7; i++) {
    const a=i*2.40, upper=i>=4;
    const dir=new THREE.Vector3(Math.sin(a),upper ? 1.35 : .62,Math.cos(a)).normalize();
    const center=dir.clone().multiplyScalar(.35);
    const leaf=part(g,leafShape,[0x47835e,0x63986c,0x78a878][i%3],
      center.x,(upper ? 1.13 : .88)+center.y,center.z);
    leaf.scale.set(.194,.38,.095);
    leaf.rotation.order='YXZ';
    leaf.rotation.y=a;
    leaf.rotation.x=Math.acos(dir.y);
  }
}

export function buildWastebasket(g) {
  drum(g, 0x799ba4, 0,.36,0, .41,.32,.70);
  drum(g, dark, 0,.716,0, .38,.38,.018);
  const rim=part(g,new THREE.TorusGeometry(.392,.047,8,24),mint,0,.73,0);
  rim.rotation.x=Math.PI/2;
  const paper=part(g,new THREE.IcosahedronGeometry(.17,0),0xffefd8,.08,.77,-.06);
  paper.scale.set(1,.81,.91);
  paper.rotation.z=.42;
}

export function buildExecutiveDesk(g) {
  const walnut = 0x845a48, brass = 0xc6a16e, leather = 0x436765;
  block(g, walnut, 0,.925,0, 4,.15,1.55,.07);
  for (const x of [-1.44,1.44]) {
    block(g, brass, x,.07,0, .83,.14,1.19);
    block(g, walnut, x,.49,0, .92,.78,1.28);
    for (const y of [.33,.66]) {
      block(g, 0xa3765d, x,y,.646, .78,.27,.045,.02);
      block(g, brass, x,y+.03,.68, .27,.044,.05,.02);
    }
  }
  block(g, walnut, 0,.62,-.45, 2.15,.48,.09);
  block(g, leather, -.1,1.019,.10, 1.64,.038,.85,.018);
  block(g, cream, .08,1.055,.08, .64,.035,.49,.016);
  block(g, brass, 1.24,1.05,.21, .59,.10,.12);
  drum(g, brass, -1.38,1.05,-.24, .26,.29,.10);
  drum(g, brass, -1.38,1.31,-.24, .046,.06,.43);
  block(g, leather, -1.38,1.58,-.21, .72,.23,.39,.11);
}

export function buildExecutiveBookcase(g) {
  const walnut = 0x805b49;
  for (const z of [-1.40,1.40]) block(g, walnut, 0,.88,z, .96,1.76,.15);
  block(g, walnut, -.41,.88,0, .12,1.68,2.76);
  for (const y of [.09,.86,1.74]) block(g, walnut, 0,y,0, 1,.13,3);
  for (const y of [.47,1.24]) {
    [mint,0xaf7762,cream,0x698895,0xc0a276].forEach((color,i) => {
      const z=-.95+i*.40;
      block(g, color, .06,y,z, .62,.59,.32);
      block(g, cream, .378,y+.04,z, .025,.13,.20,.01);
    });
  }
}
