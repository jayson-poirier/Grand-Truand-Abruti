import * as Phaser from 'phaser';
import Car from '../entities/Car.js';
import { GOAL_MARKER } from './markers.js';

// La voiture du coureur rival : suit un chemin de coins sur la route.
// Si le joueur la vole (E), elle se conduit comme une voiture normale.
export default class RivalCar extends Car {
  static sprite = 'car_green';
  static net = 'local';   // multijoueur : la course est à moi seul

  mapMarker = { ...GOAL_MARKER, color: 0x4cff6a, label: 'Rival' };
  path = [];
  raceSpeed = 330;
  onFinish = null;

  onUpdate(dt) {
    if (this.driver) return super.onUpdate(dt);
    this.lastVelocity.copy(this.body.velocity);
    if (this.wrecked || !this.path.length) return this.stop();
    const next = this.path[0];
    if (Phaser.Math.Distance.Between(this.x, this.y, next.x, next.y) < 36) {
      this.path.shift();
      if (!this.path.length) this.onFinish?.();
      return;
    }
    this.moveAngle(this.angleTo(next), this.raceSpeed);
  }
}
