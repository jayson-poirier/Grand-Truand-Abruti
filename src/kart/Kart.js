import * as Phaser from 'phaser';
import Car from '../entities/Car.js';
import { KART_COLORS } from './textures.js';

// Un kart de course : indestructible, ralenti sur le gazon, conduit par le joueur ou par l'IA.
// Pas de symbole : les karts n'existent que sur le circuit (voir KartRace.js).
export default class Kart extends Car {
  static sprite = 'kart_0';
  static hp = Infinity;
  static speed = 560;

  accel = 520;
  turnRate = 3.6;
  grip = 0.82;
  race = null;           // la course (KartRace) : phase, surface, points de passage
  autopilot = false;     // true = l'IA conduit (karts adverses, et le joueur après l'arrivée)
  skill = 1;             // vitesse max de l'IA (fraction de speed)
  lane = 0;              // décalage de l'IA par rapport à la ligne centrale (pixels)

  constructor(scene, x, y, index, race) {
    super(scene, x, y);
    this.index = index;
    this.color = KART_COLORS[index];
    this.race = race;
    this.setTexture('kart_' + index);
    this.body.setCircle(17, 24 - 17, 15 - 17).setMass(4);
  }

  // indestructible : ni dégâts reçus ni dégâts donnés
  onHit() {}
  onDeath() {}
  onTouch() {}
  onInteract() {}

  // fantôme quelques secondes : traverse les autres karts (pas les murs)
  ghost(seconds) {
    this.solid = false;
    this.setAlpha(0.5);
    this.scene.time.delayedCall(seconds * 1000, () => { if (this.active) { this.solid = true; this.setAlpha(1); } });
  }

  exit() {
    if (this.race?.running) return this.scene.say('Pas pendant la course ! (Q pour abandonner)', 1500);
    super.exit();
  }

  onUpdate(dt) {
    this.lastVelocity.copy(this.body.velocity);
    const race = this.race;
    if (!race || race.phase === 'grid') return this.stop();

    let throttle = 0, steer = 0, brake = false;
    if (this.autopilot) [throttle, steer] = this.drive(race, dt);
    else if (this.driver?.isPlayer) {
      const k = this.scene.keys;
      throttle = k.W.isDown - k.S.isDown;
      steer = k.D.isDown - k.A.isDown;
      brake = k.SPACE.isDown;
    }

    const grass = race.surfaceAt(this.x, this.y) === 'grass';
    const max = this.speed * (this.autopilot ? this.skill * race.rubberBand(this) : 1) * (grass ? 0.45 : 1);

    const fwd = new Phaser.Math.Vector2().setToPolar(this.rotation);
    const side = new Phaser.Math.Vector2().setToPolar(this.rotation + Math.PI / 2);
    let forward = this.body.velocity.dot(fwd);
    let lateral = this.body.velocity.dot(side);

    forward += throttle * this.accel * dt;
    if (!throttle) forward *= 0.985;
    if (forward > max) forward = Math.max(max, forward - 900 * dt);   // le gazon freine fort
    forward = Math.max(forward, -this.speed / 4);
    lateral *= brake ? 0.97 : this.grip;
    this.rotation += steer * this.turnRate * dt * Phaser.Math.Clamp(forward / 180, -1, 1);

    fwd.setToPolar(this.rotation);
    side.setToPolar(this.rotation + Math.PI / 2);
    this.body.velocity.set(fwd.x * forward + side.x * lateral, fwd.y * forward + side.y * lateral);
  }

  // IA : vise un point un peu plus loin sur la piste, ralentit avant les virages serrés
  // et recule quelques instants si elle reste coincée contre un mur ou un autre kart.
  drive(race, dt) {
    const forward = this.body.velocity.dot(new Phaser.Math.Vector2().setToPolar(this.rotation));
    const near = race.pointAhead(this, 2, this.lane);
    const later = race.pointAhead(this, 7, this.lane);
    const corner = Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(near.x, near.y, later.x, later.y) - this.rotation));
    const target = corner > 0.6 ? near : race.pointAhead(this, 3, this.lane);
    const diff = Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y) - this.rotation);

    if (this.reverseTime > 0) {
      this.reverseTime -= dt;
      return [-1, -Math.sign(diff)];   // en reculant, le volant est inversé
    }
    this.stuckTime = forward < 40 ? (this.stuckTime ?? 0) + dt : 0;
    if (forward > 150) this.attempts = 0;
    if (this.stuckTime > 0.8) {
      this.stuckTime = 0;
      this.reverseTime = Phaser.Math.FloatBetween(0.4, 0.9);
      this.attempts = (this.attempts ?? 0) + 1;
      if (this.attempts >= 2) this.ghost(1.5);   // encore coincé dans un carambolage : passe à travers les karts
    }

    const wanted = this.speed * this.skill * Math.max(0.4, 1 - corner * 0.5);
    const throttle = forward < wanted ? 1 : forward > wanted + 60 ? -1 : 0;
    return [throttle, Phaser.Math.Clamp(diff * 3, -1, 1)];
  }
}
