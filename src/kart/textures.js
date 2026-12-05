// Images du circuit et des karts, dessinées au code (aucun fichier à ajouter dans bibliotheque/).

// Couleurs des 6 karts : la première est celle du joueur.
export const KART_COLORS = [0xffd23f, 0xe63946, 0x3b7bff, 0x2ec4b6, 0xff7ad9, 0xf4f4f4];

const TILES = {
  kart_asphalt(g) {
    g.fillStyle(0x3a3a40).fillRect(0, 0, 64, 64);
    g.fillStyle(0x45454c);
    for (let i = 0; i < 14; i++) g.fillRect((i * 37) % 62, (i * 23) % 62, 2, 2);
  },
  kart_kerb(g) {
    for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? 0xf4f4f4 : 0xd62828).fillRect(i * 16, 0, 16, 64);
  },
  kart_grass(g) {
    g.fillStyle(0x3f9a3f).fillRect(0, 0, 64, 64);
    g.fillStyle(0x4aab47).fillRect(0, 0, 64, 32);
  },
  kart_barrier(g) {
    // mur de pneus rouge et blanc
    g.fillStyle(0x1b1b1b).fillRect(0, 0, 64, 64);
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        g.fillStyle((x + y) % 2 ? 0xf4f4f4 : 0xd62828).fillCircle(16 + x * 32, 16 + y * 32, 14);
        g.fillStyle(0x111111).fillCircle(16 + x * 32, 16 + y * 32, 6);
      }
    }
  },
  kart_start(g) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) g.fillStyle((x + y) % 2 ? 0x111111 : 0xffffff).fillRect(x * 8, y * 8, 8, 8);
    }
  },
};

function kart(g, color) {
  // vu de haut, l'avant vers la droite
  g.fillStyle(0x111111).fillRect(4, 0, 12, 7).fillRect(4, 23, 12, 7).fillRect(32, 1, 10, 6).fillRect(32, 23, 10, 6);   // pneus
  g.fillStyle(color).fillRoundedRect(2, 6, 44, 18, 5);
  g.fillStyle(0x222222).fillRect(0, 8, 4, 14);            // pare-chocs arrière
  g.fillStyle(color).fillTriangle(40, 8, 48, 15, 40, 22);  // nez
  g.fillStyle(0x111111).fillCircle(22, 15, 7);            // siège
  g.fillStyle(0xffffff).fillCircle(22, 15, 5);            // casque
  g.fillStyle(color).fillRect(22, 13, 5, 4);              // visière
}

export function createKartTextures(scene) {
  const draw = (key, w, h, fn) => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    fn(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  for (const [key, fn] of Object.entries(TILES)) draw(key, 64, 64, fn);
  KART_COLORS.forEach((color, i) => draw('kart_' + i, 48, 30, (g) => kart(g, color)));
}
