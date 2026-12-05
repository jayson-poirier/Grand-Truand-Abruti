import * as THREE from 'three';
import Car from '../../entities/Car.js';

// Modèle 3D des voitures (et de toutes les classes qui héritent de Car : PoliceCar, RivalCar…).
// Une caisse + une cabine, le sprite 2D collé sur le dessus.
const box = new THREE.BoxGeometry(1, 1, 1);
const top = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export default {
  for: Car,

  create(ctx, car) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0x222228 }));
    body.scale.set(0.92, 20, 0.8);
    body.position.y = 14;
    const cabin = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.55 }));
    cabin.scale.set(0.42, 14, 0.66);
    cabin.position.set(-0.05, 31, 0);
    const skin = new THREE.Mesh(top, new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.5 }));
    skin.position.y = 38.5;
    group.add(body, cabin, skin);
    group.userData.skin = skin.material;
    group.userData.body = body.material;
    return group;
  },

  update(ctx, group, car) {
    const { skin, body } = group.userData;
    if (group.userData.key !== car.texture.key) {   // repeinte à l'atelier ? on change l'image
      group.userData.key = car.texture.key;
      skin.map = ctx.texture(car.texture.key);
      skin.needsUpdate = true;
    }
    group.scale.set(car.displayWidth, 1, car.displayHeight);
    const tint = car.wrecked ? 0x444444 : 0xffffff;
    skin.color.setHex(tint);
    body.color.setHex(car.wrecked ? 0x111111 : 0x222228);
  },
};
