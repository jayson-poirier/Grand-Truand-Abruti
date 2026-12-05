import * as Phaser from 'phaser';
import MAP from '../map.js';
import TRACK, { TILES, TILE, WAYPOINTS, START } from './track.js';
import { createKartTextures } from './textures.js';
import Kart from './Kart.js';

// Grand Prix de karting : le coureur (R) téléporte le joueur sur le circuit de l'île.
// 6 karts (le joueur + 5 IA), 10 tours, prix selon la position, puis retour en ville à côté du coureur.
// Scène autonome par-dessus le jeu : elle construit le circuit dans GameScene (comme le casino)
// et affiche son propre HUD. Q = abandonner.

export const RULES = {
  laps: 10,
  playerSlot: 3,                                   // 4e sur la grille de départ
  prizes: [1500, 900, 600, 350, 200, 100],         // $ selon la position finale
  skills: [0.95, 0.93, 0.915, 0.9, 0.88],          // vitesse max des 5 IA
  countdown: 3,
  resultsSeconds: 6,
};

const DRIVERS = ['Toi', 'Gilles', 'Jacques', 'Lance', 'Ginette', 'Ti-Guy'];
const STYLE = { fontFamily: 'monospace', fontSize: 20, color: '#ffffff', stroke: '#000000', strokeThickness: 5 };
const N = WAYPOINTS.length;

// sol de chaque case, pour le gazon qui ralentit
const ROWS = TRACK.trim().split('\n');

export default class KartRace extends Phaser.Scene {
  constructor() { super({ key: 'kart', active: true }); }

  create() {
    this.running = false;
    this.phase = '';
    this.karts = [];
    this.hud = this.add.text(640, 52, '', { ...STYLE, fontSize: 24, align: 'center' }).setOrigin(0.5, 0).setVisible(false);
    this.board = this.add.text(16, 112, '', { ...STYLE, fontSize: 17 }).setVisible(false);
    this.big = this.add.text(640, 300, '', { ...STYLE, fontSize: 96, strokeThickness: 10 }).setOrigin(0.5).setVisible(false);
    this.input.keyboard.on('keydown-Q', () => { if (this.running) this.leave('Course abandonnée.'); });
  }

  get g() { return this.scene.get('game'); }

  // ---------- aller au circuit ----------
  invite(racer) {
    const g = this.g;
    if (this.running || g.casinoPending) return;
    const pizza = this.scene.get('pizza');
    if (pizza?.on) pizza.stop();
    this.home = { x: racer.x, y: racer.y };
    this.running = true;
    this.phase = 'travel';
    g.say('Le coureur : « Un Grand Prix de karting sur l\'île ? 10 tours, 6 karts. Embarque ! »', 3000);
    g.sound.play('confirmation_001', { volume: 0.5 });
    g.cameras.main.fadeOut(400, 0, 0, 0);
    g.cameras.main.once('camerafadeoutcomplete', () => this.enter());
  }

  enter() {
    const g = this.g;
    g.casinoPending = true;   // même verrou que GameScene.changeMap
    g.events.once('postupdate', () => {
      g.sync?.leaveWorld();
      g.entities.remove(g.player);
      g.entities.clear(true, true);
      g.walls.clear(true, true);
      g.ground.clear(true, true);
      g.entities.add(g.player);
      g.wanted = 0;
      this.buildTrack(g);
      this.spawnKarts(g);
      g.cameras.main.setBounds(0, 0, g.worldW, g.worldH);
      g.cameras.cameras.forEach((camera) => camera.centerOn(g.player.x, g.player.y));
      g.casinoPending = false;
      g.cameras.main.fadeIn(400);
      this.startCountdown();
    });
  }

  buildTrack(g) {
    createKartTextures(g);
    g.worldW = ROWS[0].length * TILE;
    g.worldH = ROWS.length * TILE;
    g.physics.world.setBounds(0, 0, g.worldW, g.worldH);
    ROWS.forEach((row, ty) => [...row].forEach((ch, tx) => {
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      const tile = TILES[ch];
      if (tile.wall) g.walls.create(x, y, tile.image).setDepth(-10).isWall = true;
      else g.ground.add(g.add.image(x, y, tile.image).setDepth(-10));
    }));
    // panneaux (deviennent des enseignes en 3D)
    const sign = (text, tx, ty) => g.ground.add(g.add.text((tx + 0.5) * TILE, (ty + 0.5) * TILE, text, {
      fontFamily: 'monospace', fontSize: 16, color: '#ffffff', backgroundColor: '#b3261e', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(-9));
    sign('DÉPART', START.x, START.y - 3);
    sign('ÉPINGLE', 72, 13);
    sign('MUR DES CHAMPIONS', 34, 23);
    sign('CIRCUIT DE L\'ÎLE', 50, 14);
    g.currentMap = TRACK;
  }

  spawnKarts(g) {
    this.karts = [];
    this.finishers = [];
    const skills = Phaser.Utils.Array.Shuffle([...RULES.skills]);
    for (let slot = 0; slot < 6; slot++) {
      // grille en quinconce derrière la ligne, face à l'ouest
      const w = WAYPOINTS[(N - 2 - slot * 1.5 | 0) % N], ahead = WAYPOINTS[(N - 1 - slot * 1.5 | 0) % N];
      const angle = Phaser.Math.Angle.Between(w.x, w.y, ahead.x, ahead.y);
      const side = (slot % 2 ? 1 : -1) * 48;
      const x = w.x + Math.cos(angle + Math.PI / 2) * side, y = w.y + Math.sin(angle + Math.PI / 2) * side;
      const isPlayer = slot === RULES.playerSlot;
      const index = isPlayer ? 0 : 1 + (slot > RULES.playerSlot ? slot - 1 : slot);
      const kart = new Kart(g, x, y, index, this);
      kart.rotation = angle;
      kart.name = DRIVERS[index];
      kart.lap = 0;
      kart.wp = this.nearestWaypoint(kart, 0, N);
      kart.lapStart = 0;
      kart.best = Infinity;
      if (isPlayer) {
        const p = g.player;
        p.car = kart;
        kart.driver = p;
        p.setVisible(false).body.enable = false;
        p.setPosition(x, y);
        this.player = kart;
      } else {
        kart.autopilot = true;
        kart.skill = skills.pop();
        kart.lane = Phaser.Math.Between(-40, 40);
      }
      this.karts.push(kart);
    }
  }

  startCountdown() {
    this.phase = 'grid';
    this.clock = 0;
    this.countdown = RULES.countdown + 0.99;
    this.hud.setVisible(true);
    this.board.setVisible(true);
    this.big.setVisible(true);
  }

  // ---------- outils pour Kart.js ----------
  surfaceAt(x, y) {
    const ch = ROWS[Math.floor(y / TILE)]?.[Math.floor(x / TILE)];
    return ch === '"' ? 'grass' : 'track';
  }

  pointAhead(kart, steps, lane = 0) {
    const a = WAYPOINTS[(kart.wp + steps) % N], b = WAYPOINTS[(kart.wp + steps + 1) % N];
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    return { x: a.x + Math.cos(angle) * lane, y: a.y + Math.sin(angle) * lane };
  }

  // l'IA ralentit un peu quand elle est loin devant le joueur, et pousse quand elle est loin derrière
  rubberBand(kart) {
    if (!this.player || this.phase !== 'race') return 1;
    const gap = (this.score(kart) - this.score(this.player)) / N;   // en tours
    return Phaser.Math.Clamp(1 - gap * 0.12, 0.92, 1.05);
  }

  nearestWaypoint(kart, from, count) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const j = (from + i) % N;
      const d = Phaser.Math.Distance.Between(kart.x, kart.y, WAYPOINTS[j].x, WAYPOINTS[j].y);
      if (d < bestD) { bestD = d; best = j; }
    }
    return count === N || bestD < TILE * 3 ? best : -1;
  }

  score(kart) {
    if (kart.finishedAt) return 1e6 - kart.finishedAt;
    const next = WAYPOINTS[(kart.wp + 1) % N];
    return kart.lap * N + kart.wp + 1 - Phaser.Math.Distance.Between(kart.x, kart.y, next.x, next.y) / 1e4;
  }

  // ---------- la course ----------
  update(time, delta) {
    if (!this.running || this.phase === 'travel') return;
    const g = this.g;
    if (g.sys.isPaused()) return;   // carte (M) ouverte, etc.
    const dt = delta / 1000;

    if (this.phase === 'grid') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      this.big.setText(now > 0 ? String(now) : '').setColor(now > 1 ? '#ff3b3b' : '#ffd23f');
      if (now !== before && now > 0) g.sound.play('door', { volume: 0.4 });
      if (this.countdown <= 0) {
        this.phase = 'race';
        this.big.setText('GO !').setColor('#4cff6a');
        this.time.delayedCall(900, () => { if (this.phase !== 'grid') this.big.setText(''); });
        g.sound.play('confirmation_001', { volume: 0.6 });
      }
    } else this.clock += dt;

    if (this.phase === 'race' || this.phase === 'results') this.track(g);
    if (this.phase === 'results') {
      this.resultsLeft -= dt;
      if (this.resultsLeft <= 0) this.leave();
    }
    this.drawHud();
  }

  track(g) {
    for (const kart of this.karts) {
      if (kart.finishedAt) continue;
      const j = this.nearestWaypoint(kart, kart.wp + 1, 6);
      if (j < 0) continue;
      if (j < kart.wp) {   // ligne d'arrivée franchie
        kart.lap++;
        if (kart.lap > 1) kart.best = Math.min(kart.best, this.clock - kart.lapStart);
        kart.lapStart = this.clock;
        if (kart.lap > RULES.laps) this.finish(kart, g);
        else if (kart === this.player && kart.lap > 1) {
          g.say(kart.lap === RULES.laps ? 'DERNIER TOUR !' : 'Tour ' + kart.lap + ' / ' + RULES.laps, 1500);
        }
      }
      kart.wp = j;
    }
  }

  finish(kart, g) {
    kart.finishedAt = this.clock;
    this.finishers.push(kart);
    if (kart !== this.player) return;
    const place = this.finishers.length;
    const prize = RULES.prizes[place - 1];
    g.player.money += prize;
    kart.autopilot = true;   // tour de refroidissement : l'IA prend le volant
    kart.skill = 0.6;
    this.phase = 'results';
    this.resultsLeft = RULES.resultsSeconds;
    this.big.setText(place === 1 ? '🏆 VICTOIRE !' : 'P' + place).setColor(place === 1 ? '#ffd23f' : '#ffffff');
    g.say('Arrivée en position ' + place + ' / 6 !  +' + prize + ' $', RULES.resultsSeconds * 1000);
    g.sound.play(place <= 3 ? 'coin' : 'error_001', { volume: 0.6 });
  }

  ranking() {
    return [...this.karts].sort((a, b) => this.score(b) - this.score(a));
  }

  drawHud() {
    const p = this.player;
    const order = this.ranking();
    const pos = order.indexOf(p) + 1;
    const lap = Phaser.Math.Clamp(p.lap, 1, RULES.laps);
    const best = p.best < Infinity ? '   meilleur ' + fmt(p.best) : '';
    this.hud.setText('🏁 GRAND PRIX   Tour ' + lap + '/' + RULES.laps + '   P' + pos + '/6   ' + fmt(this.clock) + best);
    this.board.setText(order.map((k, i) => (i + 1) + '. ' + (k === p ? '▶ ' : '  ') + k.name
      + (k.finishedAt ? '  🏁' : '')).join('\n') + '\n\nW/S/A/D conduire, ESPACE déraper\nQ : abandonner');
  }

  // ---------- retour en ville ----------
  leave(text) {
    const g = this.g;
    if (this.phase === 'travel') return;
    this.phase = 'travel';
    if (text) g.say(text, 3000);
    g.cameras.main.fadeOut(400, 0, 0, 0);
    g.cameras.main.once('camerafadeoutcomplete', () => {
      g.changeMap(MAP);
      g.events.once('postupdate', () => {   // après la reconstruction de la ville par changeMap
        const p = g.player;
        p.body.reset(this.home.x + 90, this.home.y);
        g.cameras.cameras.forEach((camera) => camera.centerOn(p.x, p.y));
        g.cameras.main.fadeIn(400);
        this.running = false;
        this.phase = '';
        this.karts = [];
        this.player = null;
        this.hud.setVisible(false);
        this.board.setVisible(false);
        this.big.setVisible(false).setText('');
      });
    });
  }
}

function fmt(seconds) {
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}
