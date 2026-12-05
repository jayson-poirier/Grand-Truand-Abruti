import Pedestrian from './Pedestrian.js';

export default class CasinoOwner extends Pedestrian {
  static sprite = 'casino_owner';
  static symbol = 'D';

  constructor(scene, x, y) {
    if (!scene.textures.exists('casino_owner')) {
      const graphics = scene.add.graphics();
      graphics.fillStyle(0x173968).fillRoundedRect(9, 20, 46, 40, 12);
      graphics.fillStyle(0xffffff).fillTriangle(24, 42, 40, 42, 32, 57);
      graphics.fillStyle(0xc72830).fillTriangle(29, 42, 35, 42, 32, 58);
      graphics.fillStyle(0xe9a46e).fillCircle(32, 25, 16);
      graphics.fillStyle(0xf1cf45).fillEllipse(32, 14, 33, 14);
      graphics.fillStyle(0xe9b83d).fillTriangle(16, 15, 47, 10, 23, 24);
      graphics.generateTexture('casino_owner', 64, 64);
      graphics.destroy();
    }
    super(scene, x, y);
    this.nameTag = scene.add.text(x, y - 45, 'DONALD TRUMP\nPROPRIÉTAIRE', {
      fontFamily: 'monospace', fontSize: 13, color: '#ffda54', align: 'center',
      backgroundColor: '#482030', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(11);
    this.once('destroy', () => this.nameTag.destroy());
  }

  onUpdate(dt) {
    super.onUpdate(dt);
    this.nameTag.setPosition(this.x, this.y - 45);
  }

  onTouch(other) {
    if (other.isWall) this.nextTurn = 0;
  }

  onInteract() {
    this.scene.say('Donald Trump : Bienvenue dans MON casino !\nSlots et blackjack : 10 $ la partie.', 6000);
  }
}
