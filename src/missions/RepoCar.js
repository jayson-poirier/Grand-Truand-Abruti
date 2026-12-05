import Car from '../entities/Car.js';
import { GOAL_MARKER } from './markers.js';

// La voiture à saisir pour le repo man : dorée, et chaque égratignure coûte cher.
export default class RepoCar extends Car {
  static sprite = 'car_yellow';

  mapMarker = GOAL_MARKER;

  constructor(scene, x, y) {
    super(scene, x, y);
    this.setTint(0xffe680);
  }
}
