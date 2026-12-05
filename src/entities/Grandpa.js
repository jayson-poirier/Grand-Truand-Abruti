import MissionNpc from '../missions/MissionNpc.js';
import Checkpoint from '../missions/Checkpoint.js';
import { SIDEWALKS, farthest } from '../missions/places.js';

// Mission « Escorte de grand-papa » : il te suit à pied ou embarque dans ton char.
// Amène-le vivant à l'hôpital (anneau rose) pendant que la police tire.
export default class Grandpa extends MissionNpc {
  static sprite = 'manold_stand';
  static symbol = 'A';
  static title = 'Escorte de grand-papa';
  static speed = 190;

  inCar = null;

  offer() {
    this.hp = 60;
    this.body.setImmovable(false);
    this.hospital = new Checkpoint(this.scene, ...Object.values(farthest(SIDEWALKS, this)));
    this.scene.addWanted(2);
    this.begin('Grand-papa : « Amène-moi à l\'hôpital, vite !\nLa police pense que tu me kidnappes… »', 120);
  }

  tick() {
    const player = this.scene.player;
    const car = player.car;
    if (this.inCar && car !== this.inCar) this.getOut();
    if (!this.inCar && car && !car.wrecked && this.distanceTo(car) < 120) this.getIn(car);

    if (this.inCar) this.setPosition(this.inCar.x, this.inCar.y);
    else if (this.distanceTo(player) > 70) this.moveToward(player);
    else this.stop();

    this.goal = 'Vie de grand-papa : ' + Math.max(0, Math.ceil(this.hp)) + '   Destination : anneau rose';
    if (this.distanceTo(this.hospital) < 130) this.succeed(700, 'Grand-papa : « Ah ! Des infirmières ! Merci, mon grand. »');
  }

  getIn(car) {
    this.inCar = car;
    this.stop();
    this.setVisible(false).body.enable = false;
    this.scene.sound.play('door');
  }

  getOut() {
    const car = this.inCar;
    this.inCar = null;
    this.setVisible(true).body.enable = true;
    this.setPosition(car.x - 60, car.y);
    if (car.wrecked) this.onHit(20, car);
  }

  onDeath() {
    if (!this.running) return;
    this.fail('Grand-papa est tombé au combat…');
    this.setTint(0x880000);
    this.scene.time.delayedCall(3000, () => { if (this.active) this.clearTint().setPosition(this.home.x, this.home.y); });
  }

  cleanup() {
    if (this.inCar) this.getOut();
    this.stop();
    this.body.setImmovable(true);
    this.hp = Infinity;
    this.hospital?.destroy();
  }
}
