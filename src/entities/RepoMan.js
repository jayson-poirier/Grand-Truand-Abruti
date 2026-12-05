import MissionNpc from '../missions/MissionNpc.js';
import RepoCar from '../missions/RepoCar.js';
import { ROADS, pickFar } from '../missions/places.js';

// Mission « Repo man » : une voiture dorée est stationnée quelque part. Ramène-la ici.
// La paye baisse avec chaque égratignure ; détruite = mission ratée.
export default class RepoMan extends MissionNpc {
  static sprite = 'soldier1_stand';
  static symbol = 'O';
  static title = 'Repo man';

  offer() {
    const spot = pickFar(ROADS, this, 1100);
    this.target = new RepoCar(this.scene, spot.x, spot.y);
    this.goal = 'Ramène la voiture dorée sans l\'abîmer (M pour la carte)';
    this.begin('Le repo man : « Le gars a pas payé son char. Ramène-le-moi.\nChaque bosse, je te la retiens sur ta paye. »', 120);
  }

  tick() {
    const car = this.target;
    if (!car.active || car.wrecked) return this.fail('La voiture dorée est finie !');
    if (this.scene.player.car === car && this.distanceTo(car) < 180) {
      const pay = Math.max(50, Math.round(600 * car.hp / 100));
      this.succeed(pay, 'Le repo man : « ' + (car.hp >= 95 ? 'Impeccable !' : 'Hmm, elle a mangé quelques coups…') + ' »');
    }
  }

  cleanup() {
    if (this.target?.active) this.target.mapMarker = null;
  }
}
