import Entity from '../Entity.js';

export default class ParkTree extends Entity {
  static symbol = 't';
  static sprite = 'tree_small';
  static net = 'local';

  constructor(scene, x, y) {
    super(scene, x, y);
    this.setDisplaySize(70, 70);
  }
}
