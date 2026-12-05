import Car from '../entities/Car.js';

// Le scooter de livraison : léger, nerveux, tourne serré. E pour monter / descendre, comme une voiture.
export default class PizzaScooter extends Car {
  static net = 'local';
  static sprite = 'motorcycle_red';
  static hp = 70;
  static speed = 520;

  accel = 560;
  turnRate = 3.8;
  grip = 0.86;
  mapMarker = { color: 0xffa13b, r: 6, label: 'Scooter' };

  constructor(scene, x, y) {
    super(scene, x, y);
    this.setDisplaySize(70, 31);
  }
}
