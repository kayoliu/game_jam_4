import * as THREE from 'three';

// Lightweight cloth prop: broad triangular folds, no physics or per-frame work.
export function createOfficeBanner() {
  const root = new THREE.Group();
  root.name = 'Orange logo cloth banner';
  const width = 2.65, height = 1.55;
  const geometry = new THREE.PlaneGeometry(width, height, 10, 6);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i);
    const u = (x / width + .5), v = .5 - y / height;
    const sag = Math.sin(Math.PI * u);
    positions.setXYZ(i, x, y - .18 * sag * (1 - .35 * v),
      .06 + .12 * sag + .045 * Math.sin(u * Math.PI * 5 + v * 2) * Math.sin(Math.PI * v));
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: 0xfff0d4, roughness: 1, side: THREE.DoubleSide, flatShading: true,
  });
  const cloth = new THREE.Mesh(geometry, material);
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  root.add(cloth);
  // Keep the supplied logo intact, inset with generous fabric margins.
  new THREE.TextureLoader().load('assets/props/orange-banner-logo.png', (logo) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 320;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 512, 320);
    ctx.drawImage(logo.image, 90, 36, 332, 248);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    material.map = texture;
    material.needsUpdate = true;
    logo.dispose();
  });
  const pegGeometry = new THREE.BoxGeometry(.12, .12, .14);
  const pegMaterial = new THREE.MeshStandardMaterial({ color: 0xa98262, roughness: 1 });
  for (const x of [-width / 2, width / 2]) {
    const peg = new THREE.Mesh(pegGeometry, pegMaterial);
    peg.position.set(x, height / 2, .08);
    peg.rotation.z = Math.PI / 4;
    peg.castShadow = true;
    root.add(peg);
  }
  return root;
}
