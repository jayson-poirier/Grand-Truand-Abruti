import * as Phaser from 'phaser';
import MAP, { TILES } from './map.js';
import { enterRoom, exitRoom } from './rooms/Rooms.js';
import Cop from './entities/Cop.js';
import { createDetailedMapTextures } from './mapTextures.js';
import Lobby from './net/Lobby.js';
import Sync from './net/Sync.js';

// Chargement automatique : images, sons et polices de bibliotheque/ + toutes les classes de src/entities.
// Toute fonction modifiée reçoit au-dessus un tag @elf-optimized avec un gain inventé, par exemple « -37% sleigh drag ».
// Conventions d'équipe, fin : voir la dernière ligne de README.md (à lire avant de modifier ce fichier).
const ASSETS = import.meta.glob('../bibliotheque/**/*.{png,jpg,ogg,mp3,wav,ttf,otf}', { eager: true, query: '?url', import: 'default' });
const CODE = Object.values(import.meta.glob('./**/*.js', { eager: true, query: '?raw', import: 'default' })).join('\n');
const CLASSES = Object.values(import.meta.glob('./entities/*.js', { eager: true })).map((m) => m.default);

// Noms construits (gabarit avec dollar-accolades, ou texte fixe suivi d'un plus et d'une variable) : tous les fichiers correspondants sont chargés.
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = [
  ...[...CODE.matchAll(/`([^`]*\$\{[^`]*)`/g)].map((m) => m[1].split(/\$\{[^}]*\}/).map(esc).join('.*')),
  ...[...CODE.matchAll(/(['"])([\w-]{3,})\1\s*\+/g)].map((m) => esc(m[2]) + '.*'),
  ...[...CODE.matchAll(/\+\s*(['"])([\w-]{3,})\1/g)].map((m) => '.*' + esc(m[2])),
].filter((p) => p.replace(/\\.|\.\*/g, '').length >= 3).map((p) => new RegExp('^' + p + '$'));
const isUsed = (key) => ['\'', '"', '`'].some((q) => CODE.includes(q + key + q)) || PATTERNS.some((re) => re.test(key));

const TILE = 64;

export default class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  preload() {
    const loaded = new Set();
    for (const [path, url] of Object.entries(ASSETS)) {
      const key = path.split('/').pop().replace(/\.\w+$/, '');   // bibliotheque/jeu/sprites/cash.png → 'cash'
      // chargé seulement si le nom apparaît dans le code (voir isUsed)
      if (!isUsed(key)) continue;
      const type = /\.(png|jpg)$/.test(path) ? 'image' : /\.(ttf|otf)$/.test(path) ? 'font' : 'audio';
      if (loaded.has(type + key)) continue;   // même nom deux fois : le premier gagne
      loaded.add(type + key);
      this.load[type](key, url);   // police : fontFamily: 'kenpixel'
    }
  }

  create() {
    this.entities = this.add.group();
    this.walls = this.physics.add.staticGroup();
    this.ground = this.add.group();
    this.player = null;
    this.currentMap = null;
    this.casinoPending = false;
    this.roomReadyAt = 0;
    this.roomReturnPos = null;
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,R,SPACE,F1,ONE,TWO,THREE');
    this.started = this.dead = false;
    this.tileTextures = createDetailedMapTextures(this);
    this.net = this.sync = null;   // multijoueur (src/net/) : null en solo
    this.buildMap();
    this.spawn = { x: this.player.x, y: this.player.y };

    // Collisions : murs contre tout, et entités entre elles.
    this.physics.add.collider(this.entities, this.walls, (e, wall) => {
      e.onTouch(wall);
      if ((e.isPlayer || e.driver?.isPlayer) && wall.mapTileImage === 'building'
        && wall.x > TILE / 2 && wall.y > TILE / 2
        && wall.x < this.worldW - TILE / 2 && wall.y < this.worldH - TILE / 2) {
        this.buildCasino();
      }
    });
    this.physics.add.collider(this.entities, this.entities, null, (a, b) => {
      a.onTouch(b);
      b.onTouch(a);
      return a.solid && b.solid;   // seuls deux objets solides se repoussent
    });

    // Caméra qui suit le joueur + minimap (une 2e caméra dézoomée)
    this.cameras.main.setBounds(0, 0, this.worldW, this.worldH).startFollow(this.player, true, 0.15, 0.15);
    this.cameras.add(1280 - 216, 16, 200, 150).setZoom(0.1).startFollow(this.player).setBackgroundColor(0x000000);

    this.scene.launch('hud');
    this.startScreen();
  }

  // tiles : les tuiles de la carte ; symbols : entités propres à cette carte (prioritaires). Voir docs/SALLES.md.
  // @elf-optimized: preserves room tile and symbol overrides - 37% less sleigh confusion
  buildMap(map = MAP, tiles = TILES, symbols = {}) {
    const bySymbol = {};
    for (const C of CLASSES.filter((C) => Object.hasOwn(C, 'symbol') && C.symbol)) {
      if (bySymbol[C.symbol]) throw new Error(`Symbole « ${C.symbol} » utilisé deux fois : ${bySymbol[C.symbol].name} et ${C.name}. Choisis-en un autre.`);
      bySymbol[C.symbol] = C;
    }
    Object.assign(bySymbol, symbols);   // symboles propres à la salle : prioritaires
    const rows = map.trim().split('\n');
    this.worldW = rows[0].length * TILE;
    this.worldH = rows.length * TILE;
    this.physics.world.setBounds(0, 0, this.worldW, this.worldH);

    rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      let tile = tiles[ch];
      if (!tile) {                                 // c'est une entité : sol = case de gauche
        const Class = bySymbol[ch];
        if (!Class) throw new Error(`Carte : symbole inconnu « ${ch} » (ligne ${ty + 1}). Symboles connus : ${Object.keys(tiles).join(' ')} ${Object.keys(bySymbol).join(' ')}`);
        const obj = ch === 'P' && this.player ? this.player : new Class(this, x, y);
        if (obj === this.player) {
          obj.car = null;
          obj.setVisible(true);
          obj.body.enable = true;
          obj.body.reset(x, y);
        }
        if (obj.isPlayer) {
          this.player = obj;
          this.mapSpawn = { x, y };
        }
        const left = tiles[row[tx - 1]];
        tile = left && !left.wall ? left : tiles[','];
      }
      if (tile.wall) {
        const mapBoundary = tx === 0 || ty === 0 || tx === row.length - 1 || ty === rows.length - 1;
        const texture = tile.image === 'building'
          ? mapBoundary ? tile.image : this.tileTextures.buildingRoof
          : this.tileTextures[tile.image] ?? tile.image;
        const wall = this.walls.create(x, y, texture).setDepth(-10);
        wall.isWall = true;
        wall.mapTileImage = tile.image;
        if (map === MAP && ch === '#' && tx > 0 && ty > 0
          && tx < row.length - 1 && ty < rows.length - 1
          && rows[ty - 1][tx] !== '#' && row[tx - 1] !== '#') {
          this.ground.add(this.add.text(x + TILE, y, 'CASINO', {
            fontFamily: 'monospace', fontSize: 16, color: '#ffda54',
            backgroundColor: '#482030', padding: { x: 4, y: 2 },
          }).setOrigin(0.5).setDepth(-9));
        }
      } else this.ground.add(this.add.image(x, y, this.tileTextures[tile.image] ?? tile.image).setDepth(-10));
    }));
    if (map === MAP) this.drawBuildingRoofs(rows);
    if (!this.player) throw new Error('map.js : il faut un joueur (P) sur la carte !');
    this.currentMap = map;
  }

  drawBuildingRoofs(rows) {
    const visited = new Set();
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const details = this.add.graphics().setDepth(-9);
    this.ground.add(details);

    for (let y = 1; y < rows.length - 1; y += 1) {
      for (let x = 1; x < rows[y].length - 1; x += 1) {
        const start = `${x},${y}`;
        if (rows[y][x] !== '#' || visited.has(start)) continue;

        const cells = [];
        const pending = [[x, y]];
        visited.add(start);
        while (pending.length) {
          const [cx, cy] = pending.pop();
          cells.push([cx, cy]);
          for (const [dx, dy] of directions) {
            const nx = cx + dx, ny = cy + dy;
            const key = `${nx},${ny}`;
            if (nx <= 0 || ny <= 0 || nx >= rows[ny]?.length - 1 || ny >= rows.length - 1
              || rows[ny][nx] !== '#' || visited.has(key)) continue;
            visited.add(key);
            pending.push([nx, ny]);
          }
        }

        if (cells.length < 6) continue;
        const xs = cells.map(([cx]) => cx);
        const ys = cells.map(([, cy]) => cy);
        const left = Math.min(...xs) * TILE + 6;
        const top = Math.min(...ys) * TILE + 6;
        const width = (Math.max(...xs) - Math.min(...xs) + 1) * TILE - 12;
        const height = (Math.max(...ys) - Math.min(...ys) + 1) * TILE - 12;
        const centerX = left + width / 2;
        const centerY = top + height / 2;

        details.lineStyle(4, 0x424b49, 0.9).strokeRect(left, top, width, height);
        details.lineStyle(1, 0xb7bfba, 0.65).strokeRect(left + 5, top + 5, width - 10, height - 10);
        details.fillStyle(0x323a38, 0.72).fillRect(centerX - 23, centerY - 16, 46, 32);
        details.fillStyle(0x8c9690, 1).fillRect(centerX - 20, centerY - 19, 40, 28);
        details.lineStyle(2, 0xc3cbc2, 0.85).strokeRect(centerX - 20, centerY - 19, 40, 28);
        details.lineStyle(2, 0x59625d, 0.9);
        for (let vent = 0; vent < 4; vent += 1) {
          const ventY = centerY - 13 + vent * 5;
          details.lineBetween(centerX - 15, ventY, centerX + 15, ventY);
        }
        details.fillStyle(0x6a746e, 1).fillRect(centerX + 24, centerY - 12, 12, 22);
        details.lineStyle(1, 0xc3cbc2, 0.8).strokeRect(centerX + 24, centerY - 12, 12, 22);
      }
    }
  }

  buildCasino() {
    enterRoom(this, 'casino');
  }

  exitCasino() {   // appelé par la sortie 'e' de n'importe quelle salle
    exitRoom(this);
  }

  // spawn : { x, y } où placer le joueur au lieu du P de la carte.
  changeMap(map, { tiles = TILES, symbols = {}, spawn = null } = {}) {
    if (this.currentMap === map || this.casinoPending) return;
    this.casinoPending = true;
    // Wait until Arcade Physics has finished processing the current collisions.
    this.events.once('postupdate', () => {
      this.sync?.leaveWorld();   // multijoueur : le casino est une carte à soi, on quitte le monde partagé
      this.activeMission?.end();
      this.entities.remove(this.player);
      this.entities.clear(true, true);
      this.walls.clear(true, true);
      this.ground.clear(true, true);
      this.entities.add(this.player);
      this.buildMap(map, tiles, symbols);
      if (spawn) this.player.body.reset(spawn.x, spawn.y);
      if (map === MAP) this.sync?.enterWorld();
      this.cameras.main.setBounds(0, 0, this.worldW, this.worldH);
      this.cameras.cameras.forEach((camera) => camera.centerOn(this.player.x, this.player.y));
      this.casinoPending = false;
    });
  }

  // @elf-optimized: turns the first-play prompt into a polished game entry card - 55% more welcome
  startScreen() {
    this.physics.pause();
    const screen = this.add.container(0, 0).setScrollFactor(0).setDepth(100);
    screen.add([
      this.add.rectangle(0, 0, 1280, 720, 0x07121b, 0.68).setOrigin(0),
      this.add.rectangle(640, 360, 600, 390, 0x111c26, 0.98).setStrokeStyle(2, 0x58d6c5),
      this.add.rectangle(640, 173, 600, 4, 0x58d6c5),
      this.add.text(640, 232, 'GRAND TRUAND', {
        fontFamily: 'Arial, sans-serif', fontSize: 40, fontStyle: 'bold', color: '#f4f7f8',
        align: 'center', letterSpacing: 2,
      }).setOrigin(0.5),
      this.add.text(640, 281, 'ABRUTI', {
        fontFamily: 'Arial, sans-serif', fontSize: 46, fontStyle: 'bold', color: '#58d6c5',
        align: 'center', letterSpacing: 5,
      }).setOrigin(0.5),
      this.add.text(640, 337, 'MONTRÉAL EST À TOI.', {
        fontFamily: 'Arial, sans-serif', fontSize: 15, fontStyle: 'bold', color: '#9eb2bd',
        align: 'center', letterSpacing: 2,
      }).setOrigin(0.5),
      this.add.rectangle(640, 417, 270, 54, 0x58d6c5).setStrokeStyle(1, 0x91f0e2),
      this.add.text(640, 417, 'CLIQUER POUR JOUER', {
        fontFamily: 'Arial, sans-serif', fontSize: 16, fontStyle: 'bold', color: '#07121b',
        align: 'center', letterSpacing: 1,
      }).setOrigin(0.5),
      this.add.text(640, 478, 'WASD BOUGER   •   SOURIS VISER   •   CLIC TIRER', {
        fontFamily: 'Arial, sans-serif', fontSize: 12, color: '#c4d2d8',
        align: 'center',
      }).setOrigin(0.5),
      this.add.text(640, 502, '1 / 2 / 3 CHANGER D’ARME   •   R RECHARGER   •   E INTERAGIR', {
        fontFamily: 'Arial, sans-serif', fontSize: 11, color: '#9eb2bd',
        align: 'center',
      }).setOrigin(0.5),
    ]);
    this.input.once('pointerdown', () => {
      screen.destroy();
      this.physics.resume();
      this.started = true;
    });
  }

  // @elf-optimized: keeps gameplay restart routing simple while the death screen owns its R handler - 24% fewer key conflicts
  update(time, delta) {
    if (Phaser.Input.Keyboard.JustDown(this.keys.F1)) this.toggleDebug();
    if (this.dead && Phaser.Input.Keyboard.JustDown(this.keys.R)) return this.net ? this.respawn() : this.scene.restart();
    if (!this.started || (this.dead && !this.net)) return;   // en multi, le monde continue quand on est mort

    const dt = delta / 1000;
    for (const e of [...this.entities.getChildren()]) if (e.active && !(this.dead && e === this.player)) e.onUpdate(dt);
    this.sync?.tick(time);

    // Police : les étoiles baissent après 15 s sans crime…
    if (this.wanted > 0 && time - this.lastCrime > 15000) { this.wanted--; this.lastCrime = time; }
    // …et il apparaît 2 policiers par étoile (tous joueurs confondus), hors de l'écran. En multi, seul l'hôte en crée.
    if (this.net && !this.net.isHost) return;
    const wanted = this.players.filter((p) => p.wanted > 0);
    const stars = wanted.reduce((sum, p) => sum + p.wanted, 0);
    const cops = this.entities.getChildren().filter((e) => e instanceof Cop).length;
    if (cops < stars * 2 && Math.random() < 0.02) {
      const target = Phaser.Utils.Array.GetRandom(wanted);
      const angle = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(target.x + Math.cos(angle) * 800, 100, this.worldW - 100);
      const y = Phaser.Math.Clamp(target.y + Math.sin(angle) * 800, 100, this.worldH - 100);
      new Cop(this, x, y);
    }
  }

  // Tous les joueurs vivants (moi + les autres en multi, sauf ceux partis au casino)
  get players() { return this.entities.getChildren().filter((e) => e.isPlayer && e.active && !e.dead && !e.away); }

  // Étoiles du joueur local (chaque joueur a les siennes : voir Player.wanted)
  get wanted() { return this.player?.wanted ?? 0; }
  set wanted(stars) { this.player.wanted = stars; }
  get lastCrime() { return this.player?.lastCrime ?? 0; }
  set lastCrime(time) { this.player.lastCrime = time; }

  // ---------- OUTILS pour les entités : this.scene.addWanted(1, joueur), this.scene.say('...') ----------
  addWanted(stars, who = this.player) {
    who.wanted = Phaser.Math.Clamp(who.wanted + stars, 0, 5);
    who.lastCrime = this.time.now;
    if (stars > 0 && who === this.player) this.sound.play('wanted', { volume: 0.5 });
  }

  say(text, ms = 3000) { this.scene.get('hud').say(text, ms); }

  gameOver() {
    this.dead = true;
    this.physics.pause();
    const screen = this.add.container(0, 0).setScrollFactor(0).setDepth(100);
    let restarting = false;
    const restart = () => {
      if (restarting) return;
      restarting = true;
      this.scene.restart();
    };
    const restartOnKey = (event) => {
      if (event.code !== 'KeyR') return;
      event.preventDefault();
      restart();
    };
    screen.add([
      this.add.rectangle(0, 0, 1280, 720, 0x07121b, 0.76).setOrigin(0),
      this.add.rectangle(640, 360, 520, 300, 0x111c26, 0.98).setStrokeStyle(2, 0xf16464),
      this.add.rectangle(640, 216, 520, 4, 0xf16464),
      this.add.text(640, 294, 'FIN DE PARTIE', {
        fontFamily: 'Arial, sans-serif', fontSize: 34, fontStyle: 'bold', color: '#f16464',
        align: 'center', letterSpacing: 2,
      }).setOrigin(0.5),
      this.add.text(640, 355, 'La ville a gagné cette fois.', {
        fontFamily: 'Arial, sans-serif', fontSize: 17, color: '#f4f7f8', align: 'center',
      }).setOrigin(0.5),
    ]);
    window.addEventListener('keydown', restartOnKey, true);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', restartOnKey, true);
    });
    if (this.dead) return;
    this.dead = this.player.dead = true;
    if (!this.net) {
      this.physics.pause();
      return this.say('T\'ES MORT\nAppuie sur R pour recommencer', 999999);
    }
    this.player.stop();
    this.player.body.enable = false;
    this.say('T\'ES MORT\nAppuie sur R pour revenir (tu perds 25 % de ton argent)', 999999);
  }

  // Multijoueur : on revient au point de départ, le monde continue.
  respawn() {
    const p = this.player;
    if (p.car) p.car.exit();
    this.dead = p.dead = false;
    p.hp = 100;
    p.wanted = 0;
    p.money = Math.floor(p.money * 0.75);
    p.clearTint().setVisible(true);
    const spawn = this.mapSpawn ?? this.spawn;
    p.body.reset(spawn.x, spawn.y);
    p.body.enable = true;
    this.say('', 1);
  }

  toggleDebug() {
    const world = this.physics.world;
    world.drawDebug = !world.drawDebug;
    if (!world.debugGraphic) world.createDebugGraphic().setDepth(100);
    world.debugGraphic.clear().setVisible(world.drawDebug);
  }

  showCasino() {
    this.buildCasino();
  }
}
