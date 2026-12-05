// Salle d'arcade : # = mur néon, . = plancher noir à damier, , = tapis cosmique.
// Z = DOOM, W = ClassiCube, Q = Stunt Ride, e = sortie, P = joueur, $ = argent.
const TILES = {
  '#': { image: 'arcade_wall', wall: true },
  '.': { image: 'arcade_floor' },
  ',': { image: 'arcade_carpet' },
};

function createTextures(scene) {
  const textures = [
    ['arcade_wall', (g) => {
      g.fillStyle(0x120a24).fillRect(0, 0, 64, 64);
      g.lineStyle(3, 0xff2bd6).strokeRect(4, 4, 56, 56);
      g.lineStyle(2, 0x2bf0ff).lineBetween(4, 32, 60, 32);
    }],
    ['arcade_floor', (g) => {
      g.fillStyle(0x16161c).fillRect(0, 0, 64, 64);
      g.fillStyle(0x24242e).fillRect(0, 0, 32, 32).fillRect(32, 32, 32, 32);
    }],
    ['arcade_carpet', (g) => {
      g.fillStyle(0x1b0f3a).fillRect(0, 0, 64, 64);
      g.fillStyle(0xffd23f).fillCircle(12, 14, 3);
      g.fillStyle(0x2bf0ff).fillTriangle(44, 8, 52, 22, 36, 22);
      g.fillStyle(0xff2bd6).fillRect(20, 40, 10, 10);
      g.lineStyle(2, 0x7cff4a).strokeCircle(48, 46, 6);
    }],
  ];
  for (const [key, draw] of textures) {
    if (scene.textures.exists(key)) continue;
    const graphics = scene.add.graphics();
    draw(graphics);
    graphics.generateTexture(key, 64, 64);
    graphics.destroy();
  }
}

export default {
  id: 'arcade',
  name: 'ARCADE',
  tiles: TILES,
  createTextures,
  enterMessage: 'Salle d\'arcade : approche une borne et appuie sur E.',
  map: `
###############
#.............#
#.Z..Z..Z..Z..#
#.............#
#..,,,,,,,,,..#
#.Q,,,$,,,,,Q.#
#..,,,,,,,,,..#
#.............#
#.W..W..W..W..#
#.............#
#......Pe.....#
###############
`,
};
