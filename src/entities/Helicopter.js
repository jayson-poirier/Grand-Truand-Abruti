import * as Phaser from 'phaser';
import Car from './Car.js';

// Un hélicoptère : une voiture SANS COLLISION. On survole les bâtiments, l'eau, les gens et les balles.
// E pour monter/descendre (seulement au-dessus d'un sol où on peut marcher),
// W/S avancer/reculer, A/D tourner (même sur place), ESPACE pour freiner (vol stationnaire).
// Pas d'image dans bibliotheque/ : le sprite est dessiné en code (makeTextures).
export default class Helicopter extends Car {
  static sprite = 'helicopter';
  static symbol = 'H';
  static speed = 450;

  accel = 350;
  turnRate = 2.5;
  drag = 0.985;         // inertie en vol (plus haut = glisse plus longtemps)
  altitude = 0;         // 0 = posé, 1 = en vol (sert à l'effet visuel)
  rotorSpeed = 0;

  constructor(scene, x, y) {
    Helicopter.makeTextures(scene);
    super(scene, x, y);
    this.solid = false;                       // ne pousse personne
    this.body.checkCollision.none = true;     // ne touche rien : ni mur, ni entité, ni balle
    this.setDepth(40);                        // au-dessus de tout
    this.shadow = scene.add.image(x, y, 'helicopter').setTint(0x000000).setAlpha(0.35).setDepth(35);
    this.rotor = scene.add.image(x, y, 'helicopter_rotor').setDepth(41);
  }

  onInteract(player) {
    super.onInteract(player);
    if (!this.driver) return;
    this.engine ??= this.scene.sound.add('enginecircular_000', { loop: true, volume: 0.25 });
    this.engine.play();
  }

  exit(force = false) {
    const spot = this.landingSpot();
    if (!spot && !force) return this.scene.say('Impossible d\'atterrir ici !');
    const pilot = this.driver;
    super.exit();
    if (spot) pilot.setPosition(spot.x, spot.y);
    this.body.setVelocity(0, 0);
    this.engine?.stop();
  }

  // Un point à côté de l'hélico sans mur dessous, ou null.
  landingSpot() {
    const walls = this.scene.walls.getChildren();
    const free = (x, y) => !walls.some((w) => Math.abs(w.x - x) < 52 && Math.abs(w.y - y) < 52);
    if (!free(this.x, this.y)) return null;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const x = this.x + Math.cos(this.rotation + Math.PI / 2 + a) * 60;
      const y = this.y + Math.sin(this.rotation + Math.PI / 2 + a) * 60;
      if (free(x, y)) return { x, y };
    }
    return null;
  }

  onUpdate(dt) {
    const k = this.scene.keys;
    const flying = this.driver?.isPlayer && this.hp > 0;
    const throttle = flying ? k.W.isDown - k.S.isDown : 0;
    const steer = flying ? k.D.isDown - k.A.isDown : 0;

    this.rotation += steer * this.turnRate * dt;
    const v = this.body.velocity;
    v.x += Math.cos(this.rotation) * throttle * this.accel * dt;
    v.y += Math.sin(this.rotation) * throttle * this.accel * dt;
    v.scale(flying && !k.SPACE.isDown ? this.drag : 0.9);
    if (v.length() > this.speed) v.setLength(this.speed);
    if (!flying && v.length() < 5) v.set(0, 0);

    // Effet visuel : décollage, ombre décalée, rotor qui tourne
    this.altitude = Phaser.Math.Linear(this.altitude, flying ? 1 : 0, dt * 1.5);
    this.rotorSpeed = Phaser.Math.Linear(this.rotorSpeed, flying ? 25 : 0, dt * 1.5);
    this.setScale(1 + this.altitude * 0.25);
    this.syncDecor(dt);
  }

  syncDecor(dt = 0) {
    const lift = this.altitude * 40;
    this.shadow.setPosition(this.x + lift, this.y + lift).setRotation(this.rotation).setScale(1 - this.altitude * 0.2);
    this.rotor.setPosition(this.x + Math.cos(this.rotation) * 8, this.y + Math.sin(this.rotation) * 8)
      .setScale(this.scale).setAlpha(this.rotorSpeed > 10 ? 0.6 : 1);
    this.rotor.rotation += this.rotorSpeed * dt;
  }

  onDeath() {
    if (this.wrecked) return;
    if (this.driver) this.exit(true);   // écrasé : on éjecte le pilote même au-dessus d'un toit
    super.onDeath();
    this.engine?.stop();
  }

  destroy(fromScene) {
    this.shadow?.destroy();
    this.rotor?.destroy();
    this.engine?.destroy();
    super.destroy(fromScene);
  }

  // Dessine les images 'helicopter' (vue de dessus, nez vers la droite) et 'helicopter_rotor' une seule fois.
  static makeTextures(scene) {
    if (scene.textures.exists('helicopter')) return;
    const g = scene.make.graphics({}, false);
    // queue + rotor de queue
    g.fillStyle(0x2f4f2f).fillRect(4, 26, 46, 8);
    g.fillStyle(0x1e331e).fillRect(0, 18, 8, 24);
    // patins
    g.fillStyle(0x222222).fillRect(42, 8, 40, 4).fillRect(42, 48, 40, 4);
    // cabine
    g.fillStyle(0x3b6b3b).fillEllipse(68, 30, 52, 36);
    g.fillStyle(0x9fd3ff).fillEllipse(84, 30, 18, 24);
    g.lineStyle(2, 0x1e331e).strokeEllipse(68, 30, 52, 36);
    g.generateTexture('helicopter', 96, 60);
    g.clear();
    // rotor principal : 2 pales en croix
    g.fillStyle(0x111111).fillRect(0, 52, 110, 6).fillRect(52, 0, 6, 110);
    g.fillStyle(0x555555).fillCircle(55, 55, 7);
    g.generateTexture('helicopter_rotor', 110, 110);
    g.destroy();
  }
}
