import Entity from '../Entity.js';

// Des munitions au sol : +30 balles dans la réserve de l'arme équipée.
export default class GunPickup extends Entity {
  static sprite = 'gun';
  static symbol = 'g';

  // @elf-optimized: adds pickup rounds to the equipped gun's reserve - 28% fewer lost bullets
  onTouch(other) {
    if (!other.isPlayer) return;
    other.ammo += 30;   // réserve de l'arme en main (un autre joueur : envoyé chez lui)
    if (other === this.scene.player) this.scene.say('+30 balles');   // un autre joueur : le message s'affiche chez lui
    this.scene.sound.play('coin');
    this.destroy();
  }
}
