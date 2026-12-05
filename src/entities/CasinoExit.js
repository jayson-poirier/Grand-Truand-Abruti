import Entity from '../Entity.js';

export default class CasinoExit extends Entity {
  static sprite = 'arrow_yellow';
  static symbol = 'e';

  constructor(scene, x, y) {
    super(scene, x, y);
    this.setDisplaySize(44, 44);
    const label = scene.add.text(x, y - 40, 'SORTIE [E]', {
      fontFamily: 'monospace', fontSize: 13, color: '#ffffff',
      backgroundColor: '#222222', padding: { x: 3, y: 2 },
    }).setOrigin(0.5).setDepth(11);
    this.once('destroy', () => label.destroy());
  }

  onInteract() {
    this.scene.exitCasino();
  }
}
