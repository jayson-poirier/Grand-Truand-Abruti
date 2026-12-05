import MissionNpc from '../missions/MissionNpc.js';
import Checkpoint from '../missions/Checkpoint.js';
import RivalCar from '../missions/RivalCar.js';
import { ROADS, nearest, farthest, roadPath } from '../missions/places.js';

// Mission « Course de rue » : parle au coureur, reviens en voiture, puis course contre son char
// jusqu'à l'anneau rose. Le premier arrivé gagne.
export default class StreetRacer extends MissionNpc {
  static sprite = 'manbrown_stand';
  static symbol = 'R';
  static title = 'Course de rue';
  static badge = '🏁';

  phase = '';
  countdown = 0;

  offer() {
    this.phase = 'wait';
    this.goal = 'Reviens voir le coureur EN VOITURE';
    this.begin('Le coureur : « Une course ? Va te chercher un char et reviens me voir. »');
  }

  tick(dt) {
    const car = this.scene.player.car;
    if (this.phase === 'wait') {
      if (car && !car.wrecked && this.distanceTo(car) < 200) this.startCountdown(car);
    } else if (this.phase === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before && this.countdown > 0) this.scene.say(String(Math.ceil(this.countdown)), 800);
      if (this.countdown <= 0) {
        this.phase = 'race';
        this.timeLeft = 60;
        this.rival.path = roadPath(this.rival, this.finish);
        this.scene.say('GO !', 1000);
        this.scene.sound.play('confirmation_001', { volume: 0.5 });
      }
    } else if (this.phase === 'race') {
      if (car && car.distanceTo(this.finish) < 140) this.succeed(450, 'Le coureur : « Pas pire pantoute ! »');
    }
  }

  startCountdown(car) {
    this.phase = 'countdown';
    this.countdown = 3.99;
    const start = nearest(ROADS, this, car, 130);
    this.finish = new Checkpoint(this.scene, ...Object.values(farthest(ROADS, start)));
    this.rival = new RivalCar(this.scene, start.x, start.y);
    this.rival.onFinish = () => { if (this.running && this.phase === 'race') this.fail('Le rival est arrivé avant toi !'); };
    this.goal = 'Arrive à l\'anneau rose avant le rival (M pour la carte)';
    this.scene.say('3', 800);
  }

  cleanup() {
    this.phase = '';
    this.finish?.destroy();
    if (this.rival?.active) {
      this.rival.path = [];
      this.rival.mapMarker = null;   // devient une voiture comme les autres
    }
  }
}
