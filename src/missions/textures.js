// Images dessinées en code pour les missions (pas besoin de fichier dans bibliotheque/).
export function ensureMissionTextures(scene) {
  if (!scene.textures.exists('mission_ring')) {
    const g = scene.add.graphics();
    g.lineStyle(8, 0xffffff).strokeCircle(60, 60, 54);   // blanc : la couleur vient de setTint (Checkpoint.ringColor)
    g.lineStyle(3, 0xffffff, 0.7).strokeCircle(60, 60, 44);
    g.generateTexture('mission_ring', 120, 120);
    g.destroy();
  }
  if (!scene.textures.exists('gift_box')) {
    const g = scene.add.graphics();
    g.fillStyle(0x000000).fillRect(2, 8, 36, 30);
    g.fillStyle(0xd62828).fillRect(4, 10, 32, 26);
    g.fillStyle(0xffd23f).fillRect(17, 10, 6, 26).fillRect(4, 20, 32, 6);
    g.fillStyle(0xffd23f).fillCircle(14, 7, 6).fillCircle(26, 7, 6);
    g.generateTexture('gift_box', 40, 40);
    g.destroy();
  }
}
