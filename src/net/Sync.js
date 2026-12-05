import * as Phaser from 'phaser';
import Entity from '../Entity.js';
import RemotePlayer from '../entities/RemotePlayer.js';

// Synchronisation multijoueur. Règles (détails dans docs/MULTIJOUEUR.md) :
// - chaque joueur possède son Player (et la voiture qu'il conduit) et l'envoie 20 fois/s (« p ») ;
// - l'hôte possède tout le reste du monde et l'envoie 10 fois/s (« s ») ;
//   chez les autres, ces entités sont des marionnettes : elles suivent le réseau sans réfléchir ;
// - les balles (static net = 'event') existent chez tout le monde : le tireur annonce son tir (« shot ») ;
// - un dégât est appliqué par le client qui possède la cible (jamais deux fois).
const CLASSES = Object.fromEntries(Object.entries(import.meta.glob('../entities/*.js', { eager: true }))
  .map(([path, module]) => [path.split('/').pop().replace('.js', ''), module.default]));
const NAMES = new Map(Object.entries(CLASSES).map(([name, C]) => [C, name]));
const Car = CLASSES.Car;
const noop = () => {};

export default class Sync {
  byId = new Map();      // netId → entité du monde
  remotes = new Map();   // id de client → RemotePlayer
  nextId = 1;
  myCar = null;          // la voiture que je conduis
  roster = new Map();    // id de client → nom (garde les joueurs pendant que je suis au casino)
  away = false;          // au casino : carte à moi seul, je ne vois plus le monde partagé
  peerAway = new Map();  // id de client → est-il au casino ?
  handingOff = false;
  lastState = 0;
  lastSnapshot = 0;

  constructor(scene, { net, name, peers }) {
    this.scene = scene;
    this.net = net;
    this.name = name;
    scene.net = net;
    scene.sync = this;

    // Les entités de la carte sont créées dans le même ordre partout : mêmes numéros chez tout le monde.
    for (const e of scene.entities.getChildren()) this.register(e);
    this.mapDone = true;
    // Les suivantes sont enregistrées une fois leur constructeur terminé (owner, damage… sont alors remplis).
    scene.entities.createCallback = (e) => queueMicrotask(() => this.register(e));
    for (const peer of peers) this.addRemote(peer.id, peer.name);
    for (const peer of peers) this.roster.set(peer.id, peer.name);

    this.ready = new Promise((resolve) => {
      this.onReady = resolve;
      if (net.isHost) resolve();
      else setTimeout(resolve, 5000);   // au cas où l'hôte ne répondrait pas
    });

    // au casino, on ignore ce qui concerne le monde partagé
    const world = (fn) => (m) => this.away || fn(m);
    net.on('peer+', (m) => this.peerJoined(m.id, m.name));
    net.on('peer-', (m) => {
      this.roster.delete(m.id);
      this.peerAway.delete(m.id);
      this.removeRemote(m.id);
    });
    net.on('p', (m) => {
      this.peerAway.set(m.from, !!m.away);
      this.checkHandoff();
      if (!this.away) this.receiveState(m);
    });
    net.on('s', world((m) => this.receiveSnapshot(m)));
    net.on('shot', world((m) => this.receiveShot(m)));
    net.on('fx', (m) => this.receiveEffect(m));
    net.on('interact', world((m) => this.receiveInteract(m)));
    net.on('claim', world((m) => this.receiveClaim(m)));
    net.on('grant', world((m) => this.receiveGrant(m)));
    net.on('deny', (m) => scene.say(m.msg));
    net.on('release', world((m) => this.receiveRelease(m)));
    net.on('host', () => this.receiveHost());
    net.on('closed', () => this.reconnect());

    const hud = scene.scene.get('hud');
    this.label = hud.add.text(1280 - 16, 720 - 16, '', {
      fontFamily: 'monospace', fontSize: 20, color: '#fff', stroke: '#000', strokeThickness: 5,
    }).setOrigin(1, 1);
  }

  // ---------- chaque image (appelé par GameScene.update) ----------
  tick(time) {
    this.watchMyCar();
    for (const e of this.byId.values()) {
      if (!e.puppet || !e.target) continue;
      e.x = Phaser.Math.Linear(e.x, e.target.x, 0.25);
      e.y = Phaser.Math.Linear(e.y, e.target.y, 0.25);
      e.rotation = Phaser.Math.Angle.RotateTo(e.rotation, e.target.r, 0.3);
      e.syncDecor?.();   // hélicoptère : ombre et rotor suivent la carcasse
    }
    if (time - this.lastState >= 50) {
      this.lastState = time;
      this.sendState();
      this.label.setText('Partie ' + this.net.code + ' · ' + (this.remotes.size + 1) + ' joueur(s)' + (this.net.isHost ? ' · hôte' : ''));
    }
    if (this.net.isHost && !this.away && time - this.lastSnapshot >= 100) {
      this.lastSnapshot = time;
      this.sendSnapshot();
    }
  }

  // ---------- entités ----------
  register(e) {
    if (!e.active || e.isPlayer || this.away) return;
    const kind = e.constructor.net ?? 'world';
    if (kind === 'event') return e.fromNet || this.announce(e);
    if (kind !== 'world' || this.byId.get(e.netId) === e) return;
    if (e.netId == null) {
      // un invité ne crée pas de monde : ce qui apparaît chez lui sans l'hôte reste local
      if (!this.net.isHost && this.mapDone) return;
      e.netId = this.nextId++;
    }
    this.byId.set(e.netId, e);
    e.once('destroy', () => this.byId.get(e.netId) === e && this.byId.delete(e.netId));
    if (!this.net.isHost) this.puppet(e);
  }

  // Une marionnette ne pense plus : elle suit la position reçue de l'hôte.
  puppet(e) {
    if (e.puppet) return;
    e.puppet = true;
    e.onUpdate = noop;
    e.onTouch = noop;
    e.onHit = noop;
    if (e instanceof Car) e.onInteract = () => this.requestCar(e);
    else if (e.onInteract !== Entity.prototype.onInteract) e.onInteract = () => this.net.send({ t: 'interact', to: 'host', id: e.netId });
    e.wasImmovable = e.body.immovable;
    e.body.stop();
    e.body.setImmovable(true);
    e.body.moves = false;
  }

  unpuppet(e) {
    if (!e.puppet) return;
    e.puppet = false;
    delete e.onUpdate;
    delete e.onTouch;
    delete e.onHit;
    delete e.onInteract;
    e.body.setImmovable(e.wasImmovable);
    e.body.moves = true;
  }

  playerById(id) {
    return id === this.net.id ? this.scene.player : this.remotes.get(id);
  }

  addRemote(id, name) {
    if (this.remotes.has(id)) return this.remotes.get(id);
    const remote = new RemotePlayer(this.scene, this.scene.spawn.x, this.scene.spawn.y, id, name);
    this.remotes.set(id, remote);
    this.scene.say(name + ' a rejoint la partie');
    return remote;
  }

  removeRemote(id) {
    const remote = this.remotes.get(id);
    if (!remote) return;
    if (remote.car) this.freeCar(remote.car);
    this.remotes.delete(id);
    this.scene.say(remote.label.text + ' est parti');
    remote.destroy();
  }

  // Nouvel hôte (l'ancien est parti, ou au casino) : si c'est moi, je reprends le monde.
  receiveHost() {
    this.handingOff = false;
    if (!this.net.isHost) return this.scene.say(this.roster.get(this.net.hostId) + ' fait maintenant tourner le monde', 2500);
    if (this.away) return this.checkHandoff();   // je suis au casino : à un joueur resté en ville, s'il y en a un
    this.takeOverWorld();
    this.onReady();   // un nouveau venu qui devient hôte n'attend plus de snapshot
    this.scene.say('C\'est toi qui fais tourner le monde maintenant.\nGarde cet onglet visible !', 5000);
  }

  peerJoined(id, name) {
    this.roster.set(id, name);
    this.peerAway.set(id, false);
    if (!this.away) this.addRemote(id, name);
    this.checkHandoff();
  }

  // Je fais tourner le monde mais je suis au casino : je le passe à un joueur resté en ville.
  // Si tout le monde est au casino, je le garde (personne ne le regarde) jusqu'au retour de quelqu'un.
  checkHandoff() {
    if (!this.away || !this.net.isHost || this.handingOff) return;
    const city = [...this.roster.keys()].find((id) => !this.peerAway.get(id));
    if (!city) return;
    this.handingOff = true;
    setTimeout(() => { this.handingOff = false; }, 2000);   // refusé (joueur parti entre-temps) : on réessaiera
    this.net.send({ t: 'handoff', id: city });
  }

  // Les marionnettes se remettent à penser (les snapshots ont gardé leur position, leur vie, leur image…)
  takeOverWorld() {
    for (const e of this.byId.values()) {
      if (e instanceof Car && e.driver?.isRemote) continue;   // conduite par un autre joueur : elle reste à lui
      this.unpuppet(e);
    }
    this.nextId = Math.max(this.nextId, ...this.byId.keys()) + 1;
  }

  // La connexion a sauté : on réessaie avec le même code jusqu'à ce que ça marche.
  async reconnect() {
    if (this.reconnecting) return;
    this.reconnecting = true;
    this.scene.player.car?.exit();   // l'hôte a rendu ma voiture au monde en me voyant partir
    for (let attempt = 1; ; attempt++) {
      this.scene.say('Connexion perdue… reconnexion (essai ' + attempt + ')', 999999);
      await new Promise((resolve) => setTimeout(resolve, Math.min(attempt, 5) * 1000));
      let welcome;
      try {
        welcome = await this.net.start(this.name, this.net.code, true);
      } catch {
        this.net.leave();
        continue;
      }
      this.reconnecting = false;
      return this.rejoined(welcome);
    }
  }

  // De retour dans la partie, avec un nouvel id : on repart de la liste de joueurs du serveur.
  rejoined(welcome) {
    for (const id of [...this.remotes.keys()]) this.removeRemote(id);
    this.roster = new Map(welcome.peers.map((peer) => [peer.id, peer.name]));
    this.handingOff = false;
    if (this.away) return this.checkHandoff();
    for (const peer of welcome.peers) this.addRemote(peer.id, peer.name);
    if (this.net.isHost) this.takeOverWorld();
    else for (const e of this.byId.values()) this.puppet(e);
    this.scene.say('Reconnecté !', 2000);
  }

  // ---------- casino (GameScene.changeMap) : une carte à moi seul ----------
  leaveWorld() {
    if (this.away) return;
    if (this.myCar?.netId != null) this.net.send({ t: 'release', ...this.carState(this.myCar) });
    this.away = true;
    this.byId.clear();
    this.remotes.clear();   // les avatars sont détruits avec la carte
    this.myCar = null;
    this.sendState();       // les autres me voient partir tout de suite
    this.checkHandoff();    // un joueur resté en ville fait tourner le monde
  }

  // Retour en ville : la carte vient d'être reconstruite, mêmes numéros que chez les autres.
  enterWorld() {
    this.away = false;
    this.nextId = 1;
    this.mapDone = false;
    for (const e of this.scene.entities.getChildren()) this.register(e);
    this.mapDone = true;
    for (const [id, name] of this.roster) this.addRemote(id, name);
  }

  // ---------- mon joueur ----------
  sendState() {
    const p = this.scene.player;
    this.net.send({
      t: 'p', name: this.name,
      x: Math.round(p.x), y: Math.round(p.y), r: +p.rotation.toFixed(2), vis: p.visible && !this.away ? 1 : 0,
      hp: Math.ceil(p.hp), money: p.money, ammo: p.ammo, wanted: p.wanted, dead: this.scene.dead ? 1 : 0,
      away: this.away ? 1 : 0,
      car: p.car?.netId != null && !this.away ? this.carState(p.car) : null,   // une voiture de mission reste chez moi
    });
  }

  receiveState(m) {
    const remote = this.remotes.get(m.from) ?? this.addRemote(m.from, m.name);
    if (remote.car && remote.car.netId !== m.car?.id) this.freeCar(remote.car);
    remote.receive(m);
    const car = m.car && this.byId.get(m.car.id);
    if (car) {
      this.applyCar(car, m.car);
      car.driver = remote;
    }
    remote.car = car || null;
  }

  // Un autre client m'envoie un effet : argent ramassé, soin, étoiles gagnées…
  receiveEffect(m) {
    const p = this.scene.player;
    if (m.wanted) this.scene.addWanted(m.wanted, p);
    if (m.money) p.money += m.money;
    if (m.ammo) p.ammo += m.ammo;
    if (m.hp > 0) p.hp = Math.min(100, p.hp + m.hp);
    if (m.ammo > 0) this.scene.say('+' + m.ammo + ' balles');
    if (m.money > 0 || m.ammo > 0 || m.hp > 0) this.scene.sound.play('coin');
  }

  // ---------- le monde (hôte → invités) ----------
  sendSnapshot() {
    const e = [];
    for (const [id, x] of this.byId) {
      if (!x.active) continue;
      const driver = x.driver === this.scene.player ? this.net.id : x.driver?.clientId;
      e.push({
        id, c: NAMES.get(x.constructor), x: Math.round(x.x), y: Math.round(x.y), r: +x.rotation.toFixed(2),
        tex: x.texture.key, tint: x.isTinted ? x.tintTopLeft : 0, vis: x.visible ? 1 : 0,
        hp: Number.isFinite(x.hp) ? Math.round(x.hp) : undefined, wr: x.wrecked ? 1 : undefined, drv: driver,
      });
    }
    this.net.send({ t: 's', e });
  }

  receiveSnapshot(m) {
    if (this.net.isHost || m.from !== this.net.hostId) return;
    const seen = new Set();
    for (const s of m.e) {
      seen.add(s.id);
      let e = this.byId.get(s.id);
      if (!e) {
        const C = CLASSES[s.c];
        if (!C) continue;
        e = new C(this.scene, s.x, s.y);
        e.netId = s.id;
        this.register(e);
        this.puppet(e);
      }
      if (e === this.scene.player.car) continue;   // c'est moi qui la conduis
      e.target = { x: s.x, y: s.y, r: s.r };
      this.applyLook(e, s);
      if (s.hp != null) e.hp = s.hp;
      if (s.wr) e.wrecked = true;
      if (e instanceof Car) e.driver = s.drv ? this.playerById(s.drv) ?? null : null;
    }
    for (const [id, e] of this.byId) if (!seen.has(id) && e !== this.scene.player.car) e.destroy();
    this.onReady();
  }

  applyLook(e, s) {
    if (e.texture.key !== s.tex) e.setTexture(s.tex);
    if (s.tint) e.setTint(s.tint);
    else if (e.isTinted) e.clearTint();
    e.setVisible(!!s.vis);
  }

  // Un invité appuie sur E près d'une entité de l'hôte (autre qu'une voiture)
  receiveInteract(m) {
    const e = this.byId.get(m.id), remote = this.remotes.get(m.from);
    if (e && remote && !e.puppet) e.onInteract(remote);
  }

  // ---------- tirs ----------
  announce(e) {
    let owner;
    if (e.owner === this.scene.player) owner = { p: this.net.id };
    else if (e.owner?.netId != null && !e.owner.puppet) owner = { id: e.owner.netId };   // un policier de l'hôte
    else return;
    this.net.send({
      t: 'shot', c: NAMES.get(e.constructor), x: Math.round(e.x), y: Math.round(e.y), a: e.rotation,
      dmg: e.damage, spd: Math.round(e.body.velocity.length()), owner,
    });
  }

  receiveShot(m) {
    const C = CLASSES[m.c];
    if (!C) return;
    const owner = (m.owner.p ? this.playerById(m.owner.p) : this.byId.get(m.owner.id)) ?? {};
    if (owner.isRemote) owner.lastShot = this.scene.time.now;   // fait fuir les piétons
    const shot = new C(this.scene, m.x, m.y, m.a, owner, { damage: m.dmg, speed: m.spd });
    shot.fromNet = true;
    if (m.dmg != null) shot.damage = m.dmg;
  }

  // ---------- voitures : l'hôte décide qui monte ----------
  carState(car) {
    return {
      id: car.netId, x: Math.round(car.x), y: Math.round(car.y), r: +car.rotation.toFixed(2), hp: Math.round(car.hp),
      tex: car.texture.key, tint: car.isTinted ? car.tintTopLeft : 0, vis: 1, wr: car.wrecked ? 1 : 0,
    };
  }

  applyCar(car, s) {
    if (car === this.scene.player.car) return;
    car.target = { x: s.x, y: s.y, r: s.r };
    car.hp = s.hp;
    if (s.wr) car.wrecked = true;
    this.applyLook(car, s);
  }

  requestCar(car) {
    if (car.hp <= 0) return this.scene.say('Cette voiture est détruite.');
    if (car.driver) return this.scene.say('Cette voiture est occupée.');
    this.net.send({ t: 'claim', to: 'host', id: car.netId });
  }

  receiveClaim(m) {
    const car = this.byId.get(m.id), remote = this.remotes.get(m.from);
    if (!this.net.isHost || !(car instanceof Car) || !remote || remote.dead || remote.away || remote.car
      || Math.hypot(car.x - remote.x, car.y - remote.y) >= 90) return;
    if (car.driver || car.hp <= 0) {
      return this.net.send({ t: 'deny', to: m.from, msg: car.hp <= 0 ? 'Cette voiture est détruite.' : 'Cette voiture est occupée.' });
    }
    car.driver = remote;
    remote.car = car;
    this.puppet(car);
    this.net.send({ t: 'grant', to: m.from, id: car.netId, x: car.x, y: car.y, r: car.rotation, hp: car.hp });
  }

  receiveGrant(m) {
    const car = this.byId.get(m.id);
    if (!car) return;
    this.unpuppet(car);
    car.setPosition(m.x, m.y);
    car.rotation = m.r;
    car.hp = m.hp;
    car.driver = null;
    car.onInteract(this.scene.player);   // monte pour de vrai (PoliceCar donne ses étoiles ici)
  }

  // Je descends (ou ma voiture explose) : je rends la voiture au monde.
  watchMyCar() {
    const car = this.scene.player.car?.netId != null ? this.scene.player.car : null;
    if (car === this.myCar) return;
    if (this.myCar?.active) {
      this.net.send({ t: 'release', ...this.carState(this.myCar) });
      if (!this.net.isHost) this.puppet(this.myCar);
    }
    this.myCar = car;
  }

  receiveRelease(m) {
    const car = this.byId.get(m.id);
    if (!car) return;
    car.setPosition(m.x, m.y);
    car.rotation = m.r;
    car.target = { x: m.x, y: m.y, r: m.r };
    car.hp = m.hp;
    if (m.wr) car.wrecked = true;
    this.applyLook(car, m);
    this.freeCar(car);
  }

  freeCar(car) {
    if (car.driver?.isRemote) car.driver.car = null;
    car.driver = null;
    if (this.net.isHost) this.unpuppet(car);
  }
}
