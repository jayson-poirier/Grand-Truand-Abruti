import Entity from '../Entity.js';

export default class CasinoMachine extends Entity {
  static solid = true;
  static bet = 10;

  constructor(scene, x, y) {
    const Machine = new.target;
    if (!scene.textures.exists(Machine.sprite)) {
      const graphics = scene.add.graphics();
      Machine.draw(graphics);
      graphics.generateTexture(Machine.sprite, 64, 64);
      graphics.destroy();
    }
    super(scene, x, y);
    this.body.setImmovable(true);
    // Arcade's circle separation also checks pushable on immovable bodies.
    this.setPushable(false);
    const label = scene.add.text(x, y - 40, Machine.label, {
      fontFamily: 'monospace', fontSize: 13, color: '#ffffff',
      backgroundColor: '#222222', padding: { x: 3, y: 2 },
    }).setOrigin(0.5).setDepth(11);
    this.once('destroy', () => label.destroy());
  }

  takeBet(player) {
    if (player.money < this.constructor.bet) {
      this.scene.say(`Il faut ${this.constructor.bet} $ pour jouer.`);
      return false;
    }
    player.money -= this.constructor.bet;
    return true;
  }
}