import MissionNpc from '../missions/MissionNpc.js';
import Checkpoint from '../missions/Checkpoint.js';
import { SIDEWALKS, pickFar, nearest } from '../missions/places.js';

// Mission « Taxi clandestin » : arrive en voiture près du client, il embarque tout seul.
// Dépose-le à l'anneau avant la fin du chrono. Vite = gros pourboire ; voiture abîmée = moins d'argent.
export default class TaxiClient extends MissionNpc {
  static sprite = 'manblue_stand';
  static symbol = 'T';
  static title = 'Taxi clandestin';
  static badge = '🚕';

  cooldown = 0;

  offer() {
    this.scene.say('Client : « Taxi ! Viens me chercher en char, je paye bien. »');
  }

  idle(dt) {
    this.cooldown -= dt;
    const car = this.scene.player.car;
    if (this.cooldown > 0 || !car || car.wrecked || this.missionBusy || this.distanceTo(car) > 110) return;
    this.car = car;
    this.carHp = car.hp;
    this.setVisible(false).body.enable = false;
    this.dest = new Checkpoint(this.scene, ...Object.values(pickFar(SIDEWALKS, this, 900)));
    this.goal = 'Dépose le client à l\'anneau rose';
    this.begin('Client : « Amène-moi là, vite ! Pas d\'égratignure ! »', 40);
  }

  tick() {
    const car = this.car;
    this.setPosition(car.x, car.y);
    if (this.scene.player.car !== car) return this.fail('Le client a sauté du char !');
    if (car.distanceTo(this.dest) < 130 && car.body.velocity.length() < 220) {
      const care = Math.max(0, car.hp) / Math.max(1, this.carHp);
      const pay = Math.round((100 + this.timeLeft * 5) * care);
      this.succeed(pay, 'Client : « Wow, merci chauffeur ! »');
    }
  }

  cleanup() {
    this.setVisible(true).body.enable = true;
    const spot = nearest(SIDEWALKS, this.car);   // descend sur le trottoir le plus proche
    this.setPosition(spot.x, spot.y);
    this.home = { x: this.x, y: this.y };
    this.dest?.destroy();
    this.cooldown = 5;
  }
}
