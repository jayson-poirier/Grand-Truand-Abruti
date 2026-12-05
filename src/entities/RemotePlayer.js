import * as Phaser from 'phaser';
import Entity from '../Entity.js';

// Un autre joueur (multijoueur). Pas de symbole : src/net/Sync.js le crée quand quelqu'un rejoint.
// Sa position vient du réseau. Modifier sa vie, son argent, ses balles ou ses étoiles
// (ex. Cash fait other.money += 50) envoie la différence à son propriétaire.
export default class RemotePlayer extends Entity {
  static sprite = 'player';
  static hp = 100;
  static solid = true;

  isPlayer = true;
  isRemote = true;
  car = null;
  lastShot = 0;
  lastCrime = 0;
  target = { x: 0, y: 0, r: 0 };

  constructor(scene, x, y, clientId, name) {
    super(scene, x, y);
    this.clientId = clientId;
    this.target = { x, y, r: 0 };
    this.body.setImmovable(true);
    this.body.moves = false;   // c'est le réseau qui le déplace
    this.setTint(0x99ccff);
    this.label = scene.add.text(x, y - 40, name, {
      fontFamily: 'monospace', fontSize: 16, color: '#fff', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(30);
    this.on('destroy', () => this.label.destroy());
  }

  // Les stats sont copiées depuis le réseau ; les modifier en jeu envoie un « fx » au propriétaire.
  get hp() { return this.stats?.hp ?? 100; }
  set hp(v) { this.change('hp', v); }
  get money() { return this.stats?.money ?? 0; }
  set money(v) { this.change('money', v); }
  get ammo() { return this.stats?.ammo ?? 0; }
  set ammo(v) { this.change('ammo', v); }
  get wanted() { return this.stats?.wanted ?? 0; }
  set wanted(v) { this.change('wanted', v); }

  change(key, value) {
    this.stats ??= { hp: 100, money: 0, ammo: 0, wanted: 0 };
    const diff = value - this.stats[key];
    this.stats[key] = value;
    if (diff && this.clientId) this.scene.net.send({ t: 'fx', to: this.clientId, [key]: diff });
  }

  // État reçu de son propriétaire (message « p »)
  receive(state) {
    this.target = state;
    this.stats = { hp: state.hp, money: state.money, ammo: state.ammo, wanted: state.wanted };
    this.dead = !!state.dead;
    this.away = !!state.away;   // au casino : invisible, et la police l'oublie
    const visible = !!state.vis && !state.car;
    this.setVisible(visible);
    this.label.setVisible(visible);
    this.body.enable = visible && !this.dead;
    this.setTint(this.dead ? 0x880000 : 0x99ccff);
  }

  onUpdate(dt) {
    // glisse vers la dernière position reçue (le réseau n'envoie que 20 fois par seconde)
    this.x = Phaser.Math.Linear(this.x, this.target.x, 0.3);
    this.y = Phaser.Math.Linear(this.y, this.target.y, 0.3);
    this.rotation = Phaser.Math.Angle.RotateTo(this.rotation, this.target.r, 0.5);
    this.label.setPosition(this.x, this.y - 40);
  }

  onHit() {}     // les dégâts sont appliqués sur l'écran de la victime
  onDeath() {}
}
