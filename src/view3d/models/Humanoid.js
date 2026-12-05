import * as THREE from 'three';
import Player from '../../entities/Player.js';
import Pedestrian from '../../entities/Pedestrian.js';
import Cop from '../../entities/Cop.js';
import MissionNpc from '../../missions/MissionNpc.js';

// Personnages 3D : jambes, corps, tête, bras ; ils marchent quand ils bougent.
// Les PNJ de mission ont un losange cyan au-dessus de la tête (comme le « ! » en 2D).
const box = new THREE.BoxGeometry(1, 1, 1);
const head = new THREE.SphereGeometry(8, 14, 10);
const marker = new THREE.OctahedronGeometry(7);
const SKIN = 0xf1c27d;

// Couleurs par personnage : chandail, pantalon. Une entrée par image du jeu (texture.key).
const LOOKS = {
  player: [0xffffff, 0x2a3a5a],
  cop: [0x1d2f6b, 0x111a33],
  pedestrian1: [0xd94f4f, 0x3a3a3a],
  pedestrian2: [0x4fa34f, 0x5a4630],
  pedestrian3: [0xe0a030, 0x2f2f45],
};
const DEFAULT_LOOK = [0x00b8cc, 0x333344];

const part = (color, sx, sy, sz, x, y, z) => {
  const mesh = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color }));
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  return mesh;
};

export default {
  for: [Player, Pedestrian, Cop, MissionNpc],

  create(ctx, entity) {
    const [shirt, pants] = LOOKS[entity.texture.key] ?? DEFAULT_LOOK;
    const armed = entity instanceof Player || entity instanceof Cop;
    const body = new THREE.Group();   // tout le corps (tourne quand le personnage tombe)

    const legL = part(pants, 7, 18, 7, 0, 9, -5), legR = part(pants, 7, 18, 7, 0, 9, 5);
    const torso = part(shirt, 10, 20, 18, 0, 28, 0);
    const skull = new THREE.Mesh(head, new THREE.MeshLambertMaterial({ color: SKIN }));
    skull.position.y = 46;
    const armR = part(shirt, armed ? 16 : 6, 6, 6, armed ? 9 : 0, armed ? 33 : 28, 11);
    const armL = part(shirt, 6, 6, 6, 0, 28, -11);
    if (!armed) { armR.scale.set(6, 18, 6); armL.scale.set(6, 18, 6); armR.position.y = armL.position.y = 28; }
    body.add(legL, legR, torso, skull, armR, armL);
    if (armed) body.add(part(0x111111, 14, 4, 4, 22, 35, 11));   // pistolet

    const group = new THREE.Group();
    group.add(body);
    if (entity instanceof MissionNpc) {
      const gem = new THREE.Mesh(marker, new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
      gem.position.y = 72;
      group.add(gem);
      group.userData.gem = gem;
    }
    Object.assign(group.userData, { body, legL, legR, step: 0 });
    return group;
  },

  update(ctx, group, entity, dt) {
    const { body, legL, legR, gem } = group.userData;
    const speed = entity.body?.velocity.length() ?? 0;
    group.userData.step += dt * speed * 0.09;
    const swing = speed > 5 ? Math.sin(group.userData.step) * 0.6 : 0;
    legL.rotation.z = swing;
    legR.rotation.z = -swing;
    // un personnage à terre (joueur mort, grand-papa blessé…) : couché sur le dos
    const down = entity.isPlayer && entity.scene?.dead;
    body.rotation.z = down ? Math.PI / 2 : 0;
    body.position.y = down ? 8 : 0;
    if (gem) {
      gem.visible = !!entity.badgeText?.visible;
      gem.rotation.y += dt * 2;
      gem.position.y = 72 + Math.sin(gem.rotation.y * 2) * 3;
    }
  },
};
