import * as THREE from 'three';

// Modèle 3D par défaut, pour toute entité sans fichier dans models/ :
//   - solide : le sprite 2D est empilé en couches (effet « extrudé ») ;
//   - dessinée sous les autres (depth < 0, ex. atelier de peinture) : posée à plat au sol ;
//   - sinon (argent, soin, munitions…) : image debout qui fait face à la caméra.
const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export default {
  create(ctx, entity) {
    const { solidHeight, layers, flatHeight, standingLift } = ctx.config.entity;
    const group = new THREE.Group();
    group.userData.mats = [];

    if (!entity.solid && entity.depth >= 0) {
      const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.3 });
      const sprite = new THREE.Sprite(mat);
      group.add(sprite);
      group.userData.mats.push(mat);
      Object.assign(group.userData, { sprite, lift: standingLift });
      return group;
    }

    const count = entity.solid ? layers : 1;
    for (let i = 0; i < count; i++) {
      const shade = count === 1 ? 1 : 0.45 + 0.55 * (i / (count - 1));   // couches du bas plus sombres
      const mat = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.5, color: new THREE.Color(shade, shade, shade) });
      const layer = new THREE.Mesh(plane, mat);
      layer.position.y = count === 1 ? flatHeight : (solidHeight * (i + 1)) / count;
      group.add(layer);
      group.userData.mats.push(mat);
    }
    return group;
  },

  update(ctx, group, entity) {
    // l'image peut changer en cours de jeu (ex. voiture repeinte) : on suit entity.texture.key
    if (group.userData.key !== entity.texture.key) {
      group.userData.key = entity.texture.key;
      const map = ctx.texture(entity.texture.key);
      for (const mat of group.userData.mats) { mat.map = map; mat.needsUpdate = true; }
    }
    const { sprite, lift } = group.userData;
    if (sprite) {
      sprite.scale.set(entity.displayWidth, entity.displayHeight, 1);
      sprite.position.y = lift + entity.displayHeight / 2;
    } else {
      group.scale.set(entity.displayWidth, 1, entity.displayHeight);
    }
  },
};
