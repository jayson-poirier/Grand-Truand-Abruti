import * as THREE from 'three';
import Bullet from '../../entities/Bullet.js';

// Balle 3D : une petite sphère jaune qui brille, à hauteur d'arme.
const geometry = new THREE.SphereGeometry(4, 8, 6);
const material = new THREE.MeshBasicMaterial({ color: 0xffe14d });

export default {
  for: Bullet,

  create() {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 35;   // hauteur du pistolet (voir Humanoid.js)
    const group = new THREE.Group();
    group.add(mesh);
    return group;
  },
};
