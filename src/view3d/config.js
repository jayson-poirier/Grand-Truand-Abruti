// Réglages de la vue 3D : tout est modifiable ici sans toucher au reste.
// Unités : 1 pixel du jeu 2D = 1 unité 3D (une case = 64).
export default {
  // Caméra à la 3e personne, par-dessus l'épaule.
  camera: {
    fov: 65,
    distance: 130,          // recul derrière le joueur
    height: 62,             // hauteur de la caméra
    shoulder: 30,           // décalage vers l'épaule droite (0 = centré)
    headHeight: 44,         // point que la caméra regarde (tête du joueur)
    lookAhead: 260,         // distance du point visé devant le joueur
    pitch: [-0.6, 0.45],    // limites pour regarder en bas / en haut (radians)
    smooth: 0.3,            // 0 = immobile, 1 = colle au joueur
    mouseSensitivity: 0.0026,
    keyTurnSpeed: 2.6,      // flèches gauche/droite (radians par seconde)
    // en voiture : caméra de poursuite derrière le char
    car: { distance: 230, height: 105, shoulder: 0, headHeight: 40, follow: 4 },
  },

  // Terrain : caractère de map.js → hauteur (un intervalle [min, max] = hauteur au hasard, fixe par case).
  // L'image vient de TILES dans map.js ; sideColor teinte les côtés.
  tiles: {
    '#': { height: [70, 170], sideColor: 0x9a9aa8 },
    '~': { height: -12 },
    '.': { height: 0 },
    ',': { height: 5 },
    '"': { height: 3 },
  },
  defaultTile: { height: 0 },

  // Entités sans modèle dédié (voir models/).
  entity: {
    solidHeight: 34,        // solide : le sprite est « extrudé » en couches sur cette hauteur
    layers: 7,
    standingLift: 6,        // non solide (argent, soin…) : image debout, face à la caméra
    flatHeight: 2,          // entité dessinée sous les autres (depth < 0) : posée à plat
  },

  scene: {
    sky: 0x8fc3ea,
    outside: 0x3d6b35,      // le sol autour de la ville
    fog: [700, 2000],       // début et fin du brouillard
    ambient: 1.6,
    sun: 2.2,
    sunDirection: [-0.5, 1, 0.35],
  },
};
