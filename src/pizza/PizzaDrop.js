import Checkpoint from '../missions/Checkpoint.js';

// L'adresse d'un client : un anneau orange (2D, minimap, carte M et 3D).
export default class PizzaDrop extends Checkpoint {
  ringColor = 0xffa13b;
  mapMarker = { color: 0xffa13b, r: 8, label: 'Livraison' };

  constructor(scene, x, y) {
    super(scene, x, y);
    this.setTint(this.ringColor);   // les champs de cette classe n'existent qu'après super()
  }
}
