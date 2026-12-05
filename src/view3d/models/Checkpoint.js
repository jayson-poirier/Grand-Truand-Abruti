import * as THREE from 'three';
import Checkpoint from '../../missions/Checkpoint.js';

// Anneau de mission en 3D : un tore rose qui tourne + une colonne de lumière, style GTA.
export default {
  for: Checkpoint,

  create() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(46, 5, 12, 40).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8 }),
    );
    ring.position.y = 8;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(40, 40, 260, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
    );
    beam.position.y = 130;
    group.add(ring, beam);
    group.userData.ring = ring;
    return group;
  },

  update(ctx, group, checkpoint, dt) {
    group.userData.ring.rotation.y += dt * 2;
    group.userData.ring.position.y = 8 + Math.sin(checkpoint.pulse) * 4;
  },
};
