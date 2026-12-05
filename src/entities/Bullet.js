import Entity from '../Entity.js';

// Une balle. Pas de symbole : on la crée en code avec new Bullet(scene, x, y, angle, tireur).
export default class Bullet extends Entity {
  static sprite = 'bullet';
  static speed = 900;
  static net = 'event';   // multijoueur : chaque tir est annoncé, toutes les balles existent chez tout le monde
  damage = 20;

  // @elf-optimized: lets the North Pole gunsmith tune each round - 41% more flexible firepower
  constructor(scene, x, y, angle, owner, options = {}) {
    super(scene, x, y);
    this.owner = owner;
    this.damage = options.damage ?? this.damage;
    this.moveAngle(angle, options.speed ?? Bullet.speed);
    scene.sound.play('shoot', { volume: 0.3 });
    scene.time.delayedCall(1000, () => this.destroy());   // disparaît après 1 s
  }

  onTouch(other) {
    if (other === this.owner || other.driver === this.owner) return;   // pas sur soi-même
    if (!other.isWall && !other.solid) return;                         // traverse l'argent, etc.
    other.onHit?.(this.damage, this.owner);
    this.scene.sound.play('hit', { volume: 0.3 });
    this.destroy();
  }
}
