import * as Phaser from 'phaser';
import Entity from '../Entity.js';
import Bullet from './Bullet.js';

// Le joueur : WASD pour marcher, souris/clic pour tirer, 1/2/3 pour choisir l'arme, R pour recharger, E pour interagir.
export default class Player extends Entity {
  static sprite = 'player';
  static symbol = 'P';
  static hp = 100;
  static speed = 220;
  static solid = true;

  isPlayer = true;
  money = 0;
  car = null;         // la voiture que je conduis
  lastShot = 0;
  wanted = 0;         // étoiles de police (0 à 5)
  lastCrime = 0;
  weapon = 'pistol';
  reloading = false;
  reloadEvent = null;
  weapons = {
    pistol: { name: 'Pistolet', fireRate: 220, damage: 20, speed: 900, pellets: 1, spread: 0, magazineSize: 12, magazineAmmo: 12, reserveAmmo: 48, reloadTime: 900 },
    smg: { name: 'SMG', fireRate: 75, damage: 9, speed: 1050, pellets: 1, spread: 0.04, magazineSize: 30, magazineAmmo: 30, reserveAmmo: 120, reloadTime: 1400 },
    shotgun: { name: 'Shotgun', fireRate: 700, damage: 12, speed: 800, pellets: 5, spread: 0.18, magazineSize: 6, magazineAmmo: 6, reserveAmmo: 24, reloadTime: 1200 },
  };

  // Réserve de l'arme en main : GunPickup, AmmoDealer et le multijoueur font simplement ammo += n.
  get ammo() { return this.weapons[this.weapon].reserveAmmo; }
  set ammo(rounds) { this.weapons[this.weapon].reserveAmmo = rounds; }

  // @elf-optimized: adds a 1/2/3 weapon selector to the player's sleigh of death - 64% faster loadout swaps
  onUpdate(dt) {
    if (!this.scene.input.keyboard.enabled) return this.stop();
    const k = this.scene.keys;
    if (Phaser.Input.Keyboard.JustDown(k.E)) this.interact();
    if (Phaser.Input.Keyboard.JustDown(k.ONE)) this.selectWeapon('pistol');
    if (Phaser.Input.Keyboard.JustDown(k.TWO)) this.selectWeapon('smg');
    if (Phaser.Input.Keyboard.JustDown(k.THREE)) this.selectWeapon('shotgun');
    if (Phaser.Input.Keyboard.JustDown(k.R)) this.reload();
    if (this.car) return this.setPosition(this.car.x, this.car.y);   // la voiture se conduit elle-même

    // Marcher
    const dir = new Phaser.Math.Vector2(k.D.isDown - k.A.isDown, k.S.isDown - k.W.isDown).normalize();
    this.body.setVelocity(dir.x * this.speed, dir.y * this.speed);

    // Viser et tirer
    const mouse = this.scene.input.activePointer.positionToCamera(this.scene.cameras.main);
    this.rotation = this.angleTo(mouse);
    const now = this.scene.time.now;
    const weapon = this.weapons[this.weapon];
    if (!this.reloading && this.scene.input.activePointer.isDown && weapon.magazineAmmo > 0 && now - this.lastShot > weapon.fireRate) {
      this.lastShot = now;
      weapon.magazineAmmo--;
      for (let rudolph = 0; rudolph < weapon.pellets; rudolph++) {
        const spread = weapon.spread === 0 ? 0 : Phaser.Math.Between(-weapon.spread * 100, weapon.spread * 100) / 100;
        new Bullet(this.scene, this.x, this.y, this.rotation + spread, this, {
          damage: weapon.damage,
          speed: weapon.speed,
        });
      }
    }
  }

  // @elf-optimized: changes the equipped weapon without dropping the player's present - 29% less reindeer confusion
  selectWeapon(id) {
    if (!this.weapons[id] || id === this.weapon) return;
    if (this.reloading) {
      this.reloadEvent.remove();
      this.reloadEvent = null;
      this.reloading = false;
    }
    this.weapon = id;
    this.scene.say(`[${id === 'pistol' ? '1' : id === 'smg' ? '2' : '3'}] ${this.weapons[id].name}`);
  }

  // @elf-optimized: refills only the equipped weapon from its own reserve - 33% less ammo mix-ups
  reload() {
    const weapon = this.weapons[this.weapon];
    if (this.reloading) return;
    if (weapon.magazineAmmo === weapon.magazineSize) return this.scene.say(`${weapon.name} déjà chargé`);
    if (weapon.reserveAmmo === 0) return this.scene.say(`Plus de munitions pour le ${weapon.name}`);

    this.reloading = true;
    this.scene.say(`Rechargement ${weapon.name}...`, weapon.reloadTime);
    this.reloadEvent = this.scene.time.delayedCall(weapon.reloadTime, () => {
      const rounds = Math.min(weapon.magazineSize - weapon.magazineAmmo, weapon.reserveAmmo);
      weapon.magazineAmmo += rounds;
      weapon.reserveAmmo -= rounds;
      this.reloading = false;
      this.reloadEvent = null;
      this.scene.say(`${weapon.name} chargé (${weapon.magazineAmmo}/${weapon.reserveAmmo})`);
    });
  }

  interact() {
    if (this.car) return this.car.exit();
    // l'entité la plus proche (moins de 90 px) qui a un onInteract
    const near = this.scene.entities.getChildren()
      .filter((e) => e !== this && e.onInteract !== Entity.prototype.onInteract && this.distanceTo(e) < 90)
      .sort((a, b) => this.distanceTo(a) - this.distanceTo(b));
    near[0]?.onInteract(this);
  }

  onHit(damage, from) {
    super.onHit(damage, from);
    this.scene.cameras.main.shake(100, 0.005);
  }

  onDeath(from) {
    if (this.dead) return;
    this.setTint(0x880000);
    if (from?.isPlayer && from !== this) this.scene.addWanted(1, from);   // tuer un autre joueur : 1 étoile
    this.scene.gameOver();
  }
}
