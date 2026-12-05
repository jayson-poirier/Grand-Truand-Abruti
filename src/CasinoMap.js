// Casino : # = mur, . = velours vert, , = tapis rouge, " = plancher.
// s = machine à sous, b = blackjack, o = propriétaire, Z = borne d'arcade (DOOM), e = sortie.
// Chaque partie coûte 10 $. Blackjack : E distribue ou tire, ESPACE reste,
// ÉCHAP ou s'éloigner abandonne la mise.
export const TILES = {
  '#': { image: 'casino_wall', wall: true },
  '.': { image: 'casino_velvet' },
  ',': { image: 'casino_carpet' },
  '"': { image: 'casino_floor' },
};

export function createCasinoTextures(scene) {
  const textures = [
    ['casino_wall', (g) => {
      g.fillStyle(0x392239).fillRect(0, 0, 64, 64);
      g.lineStyle(3, 0xc49942).strokeRect(3, 3, 58, 58);
      g.lineStyle(1, 0x7d5739).strokeRect(8, 8, 48, 48);
      g.fillStyle(0x987333).fillPoints([
        { x: 32, y: 24 }, { x: 38, y: 32 }, { x: 32, y: 40 }, { x: 26, y: 32 },
      ], true);
    }],
    ['casino_carpet', (g) => {
      g.fillStyle(0x762338).fillRect(0, 0, 64, 64);
      g.lineStyle(2, 0xa9444d).strokeRect(1, 1, 62, 62);
      g.lineStyle(2, 0xd7ac59).strokePoints([
        { x: 32, y: 12 }, { x: 52, y: 32 }, { x: 32, y: 52 }, { x: 12, y: 32 },
      ], true);
      g.fillStyle(0xd7ac59).fillCircle(32, 32, 3);
    }],
    ['casino_velvet', (g) => {
      g.fillStyle(0x174c3e).fillRect(0, 0, 64, 64);
      g.lineStyle(2, 0x297460).strokeRect(2, 2, 60, 60);
      g.fillStyle(0xc9a754).fillCircle(8, 8, 2).fillCircle(56, 8, 2)
        .fillCircle(8, 56, 2).fillCircle(56, 56, 2);
    }],
    ['casino_floor', (g) => {
      g.fillStyle(0x765034).fillRect(0, 0, 64, 64);
      g.lineStyle(2, 0x4a2d21).strokeRect(0, 0, 64, 64);
      g.lineStyle(1, 0xa47748).lineBetween(0, 16, 64, 16).lineBetween(0, 48, 64, 48);
      g.lineStyle(1, 0x4a2d21).lineBetween(32, 0, 32, 16).lineBetween(16, 16, 16, 48).lineBetween(48, 48, 48, 64);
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

export default `
#########################
#"""""""""""""""""""""""#
#"..........o.........."#
#"..s..s.......s..s..Z."#
#"...$..........$......"#
#"...####.......####..."#
#"....................."#
#".........b..........."#
#"....................."#
#"...s.............s..."#
#"...####.......####..."#
#"....,,,,,,,,,,,,,...."#
#"....,...........,...."#
#"....,....$......,...."#
#"....,....P.e....,...."#
#"....,,,,,,,,,,,,,...."#
#########################
`;
