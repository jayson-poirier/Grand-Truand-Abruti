import Entity from '../Entity.js';
import { ensureMissionTextures } from './textures.js';
import { GOAL_MARKER } from './markers.js';

// Un cadeau perdu par le traîneau : se ramasse à pied ou en voiture.
export default class Gift extends Entity {
  static sprite = 'gift_box';
  static net = 'local';   // multijoueur : objet de MA mission

  mapMarker = GOAL_MARKER;
  owner = null;   // le PNJ de mission qui compte les cadeaux
  bob = Math.random() * 6;

  constructor(scene, x, y) {
    ensureMissionTextures(scene);
    super(scene, x, y);
  }

  onUpdate(dt) {
    this.bob += dt * 3;
    this.setAngle(Math.sin(this.bob) * 12);
  }

  onTouch(other) {
    if (!other.isPlayer && !other.driver?.isPlayer) return;
    this.scene.sound.play('coin');
    this.owner?.giftFound();
    this.destroy();
  }
}
