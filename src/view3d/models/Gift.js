import * as THREE from 'three';
import Gift from '../../missions/Gift.js';

// Cadeau 3D : une boîte rouge avec un ruban doré, qui flotte et tourne.
const box = new THREE.BoxGeometry(1, 1, 1);
const red = new THREE.MeshLambertMaterial({ color: 0xd62828 });
const gold = new THREE.MeshLambertMaterial({ color: 0xffd23f });

export default {
  for: Gift,

  create() {
    const group = new THREE.Group();
    const inner = new THREE.Group();
    const parts = [
      [red, [28, 28, 28], [0, 0, 0]],
      [gold, [30, 30, 6], [0, 0, 0]],
      [gold, [6, 30, 30], [0, 0, 0]],
      [gold, [10, 8, 10], [0, 18, 0]],
    ];
    for (const [mat, scale, pos] of parts) {
      const mesh = new THREE.Mesh(box, mat);
      mesh.scale.set(...scale);
      mesh.position.set(...pos);
      inner.add(mesh);
    }
    group.add(inner);
    group.userData.inner = inner;
    return group;
  },

  update(ctx, group, gift) {
    group.rotation.y = gift.bob;   // on tourne au lieu de suivre la rotation 2D
    group.userData.inner.position.y = 26 + Math.sin(gift.bob * 2) * 6;
  },
};
