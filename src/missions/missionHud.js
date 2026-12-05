// Texte de la mission en cours, affiché dans la scène HUD (sans modifier Hud.js).
const STYLE = { fontFamily: 'monospace', fontSize: 20, color: '#00e5ff', stroke: '#000000', strokeThickness: 5 };

export function setMissionText(scene, text) {
  const hud = scene.scene.get('hud');
  if (!hud?.sys.isActive()) return;
  if (!hud.missionText?.scene) hud.missionText = hud.add.text(16, 52, '', STYLE);
  hud.missionText.setText(text);
}
