import { Group } from 'three';

export function makeOfficeBoss(makeChar, box, cyl) {
  const coat = 0x252b38, lapel = 0x475060, hair = 0x423a3b, shirt = 0xe8ddc9;
  const boss = makeChar({ skin: 0xdca784, shirt, jacket: coat, pants: 0x262936,
    shoe: 0x16151a, hair, tie: 0x842a32, bald: true }, 1.28);
  const { body, head, armL, armR, legL, legR } = boss;
  head.position.z = 0.08;
  legL.position.x = -0.24;
  legR.position.x = 0.24;
  armL.position.x = -0.54;
  armR.position.x = 0.54;

  // 寬肩、收短的外套與正面凸出的肚子，從俯視鏡頭也能辨認輪廓。
  cyl(body, 0.55, 0.58, 0.59, coat, 0, 0.75, 0.035, 8).scale.z = 0.75;
  box(body, 1.03, 0.28, 0.55, coat, 0, 1.28, -0.015);
  box(body, 0.26, 0.26, 0.04, shirt, 0, 1.3, 0.277, false);
  box(body, 0.1, 0.22, 0.055, 0x842a32, 0, 1.31, 0.307, false);
  for (const side of [-1, 1]) {
    box(body, 0.15, 0.32, 0.07, lapel, side * 0.17, 1.23, 0.29, false).rotation.z = -side * 0.47;
    box(head, 0.29, 0.085, 0.11, hair, side * 0.19, 0.42, 0.405, false).rotation.z = side * 0.32;
    box(head, 0.09, 0.19, 0.43, 0x60595a, side * 0.406, 0.4, -0.07, false);
  }
  box(head, 0.12, 0.15, 0.15, boss.skinMat ?? 0xdca784, 0, 0.23, 0.404, false);

  const folded = new Group();
  body.add(folded);
  for (const side of [-1, 1]) {
    box(folded, 0.27, 0.44, 0.34, coat, side * 0.51, 1.03, 0.13).rotation.x = -0.42;
    const y = side < 0 ? 1.12 : 1.03;
    box(folded, 0.55, 0.2, 0.22, lapel, side * 0.24, y, 0.39).rotation.z = -side * 0.22;
    box(folded, 0.18, 0.14, 0.17, boss.skinMat ?? 0xdca784, -side * 0.06, y + 0.07, 0.42, false);
  }
  boss.foldedArms = folded;
  return boss;
}

export function updateBossPose(boss, state, player, dt) {
  const stopped = state.state === 'drop';
  const throwing = stopped && state.thrown != null && state.wait >= 0.5;
  boss.foldedArms.visible = stopped && !throwing;
  boss.armL.visible = boss.armR.visible = !boss.foldedArms.visible;
  if (throwing) {
    boss.armR.rotation.x = state.thrown ? -1.1 : -2.6;
    boss.armL.rotation.x = -0.35;
  }
  const dx = player.x - state.x, dy = player.y - state.y;
  const angle = Math.atan2(dx, dy) - boss.heading;
  const turn = stopped ? Math.max(-0.52, Math.min(0.52, Math.atan2(Math.sin(angle), Math.cos(angle)))) : 0;
  boss.head.rotation.y += (turn - boss.head.rotation.y) * Math.min(1, 5 * dt);
}
