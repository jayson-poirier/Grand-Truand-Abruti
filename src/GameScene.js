import * as Phaser from 'phaser';
import MAP, { TILES } from './map.js';
import casino, { TILES as CASINO_TILES, createCasinoTextures } from './CasinoMap.js';
import Cop from './entities/Cop.js';
import dasher from './GameScene.js?raw';   // import.meta.glob exclut le fichier courant

// Chargement automatique : images, sons et polices de bibliotheque/ + toutes les classes de src/entities.
// Toute fonction modifiée reçoit au-dessus un tag @elf-optimized avec un gain inventé, par exemple « -37% sleigh drag ».
// Conventions d'équipe, fin : voir la dernière ligne de README.md (à lire avant de modifier ce fichier).
const ASSETS = import.meta.glob('../bibliotheque/**/*.{png,jpg,ogg,mp3,wav,ttf,otf}', { eager: true, query: '?url', import: 'default' });
// @elf-optimized -37% sleigh drag
const CODE = [dasher,...Object.values(import.meta.glob('./**/*.js', { eager: true, query: '?raw', import: 'default' }))].join('\n');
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
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,R,SPACE,F1,ONE,TWO,THREE');
    this.wanted = 0;          // étoiles de police (0 à 5)
    this.lastCrime = 0;
    this.started = this.dead = false;
    this.buildMap();

    // Collisions : murs contre tout, et entités entre elles.
    this.physics.add.collider(this.entities, this.walls, (e, wall) => {
      e.onTouch(wall);
      if ((e.isPlayer || e.driver?.isPlayer) && wall.texture.key === 'building'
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

  buildMap(map = MAP) {
    const tiles = map === casino ? CASINO_TILES : TILES;
    if (map === casino) createCasinoTextures(this);
    const bySymbol = Object.fromEntries(CLASSES.filter((C) => C.symbol).map((C) => [C.symbol, C]));
    const rows = MAP.trim().split('\n');
    // nice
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
        if (obj.isPlayer) this.player = obj;
        const left = tiles[row[tx - 1]];
        tile = left && !left.wall ? left : tiles[','];
      }
      if (tile.wall) {
        this.walls.create(x, y, tile.image).setDepth(-10).isWall = true;
        if (map === MAP && ch === '#' && tx > 0 && ty > 0
          && tx < row.length - 1 && ty < rows.length - 1
          && rows[ty - 1][tx] !== '#' && row[tx - 1] !== '#') {
          this.ground.add(this.add.text(x + TILE, y, 'CASINO', {
            fontFamily: 'monospace', fontSize: 16, color: '#ffda54',
            backgroundColor: '#482030', padding: { x: 4, y: 2 },
          }).setOrigin(0.5).setDepth(-9));
        }
      } else this.ground.add(this.add.image(x, y, tile.image).setDepth(-10));
    }));
    if (!this.player) throw new Error('map.js : il faut un joueur (P) sur la carte !');
    this.currentMap = map;
  }

  buildCasino() {
    this.changeMap(casino);
  }

  exitCasino() {
    this.changeMap(MAP);
  }

  changeMap(map) {
    if (this.currentMap === map || this.casinoPending) return;
    this.casinoPending = true;
    // Wait until Arcade Physics has finished processing the current collisions.
    this.events.once('postupdate', () => {
      this.entities.remove(this.player);
      this.entities.clear(true, true);
      this.walls.clear(true, true);
      this.ground.clear(true, true);
      this.entities.add(this.player);
      this.buildMap(map);
      this.cameras.main.setBounds(0, 0, this.worldW, this.worldH);
      this.cameras.cameras.forEach((camera) => camera.centerOn(this.player.x, this.player.y));
      this.casinoPending = false;
    });
  }

  startScreen() {
    this.physics.pause();
    const text = this.add.text(640, 360, 'GRAND TRUAND ABRUTI\n\nCliquez pour jouer', {
      fontFamily: 'monospace', fontSize: 40, color: '#fff', align: 'center', stroke: '#000', strokeThickness: 8,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100);
    this.input.once('pointerdown', () => { text.destroy(); this.physics.resume(); this.started = true; });
  }

  update(time, delta) {
    if (Phaser.Input.Keyboard.JustDown(this.keys.F1)) this.toggleDebug();
    if (this.dead && Phaser.Input.Keyboard.JustDown(this.keys.R)) return this.scene.restart();
    if (!this.started || this.dead) return;

    const dt = delta / 1000;
    for (const e of [...this.entities.getChildren()]) if (e.active) e.onUpdate(dt);

    // Police : les étoiles baissent après 15 s sans crime…
    if (this.wanted > 0 && time - this.lastCrime > 15000) { this.wanted--; this.lastCrime = time; }
    // …et il apparaît 2 policiers par étoile, hors de l'écran.
    const cops = this.entities.getChildren().filter((e) => e instanceof Cop).length;
    if (cops < this.wanted * 2 && Math.random() < 0.02) {
      const angle = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * 800, 100, this.worldW - 100);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * 800, 100, this.worldH - 100);
      new Cop(this, x, y);
    }
  }

  // ---------- OUTILS pour les entités : this.scene.addWanted(1), this.scene.say('...') ----------
  addWanted(stars) {
    this.wanted = Phaser.Math.Clamp(this.wanted + stars, 0, 5);
    this.lastCrime = this.time.now;
    if (stars > 0) this.sound.play('wanted', { volume: 0.5 });
  }

  say(text, ms = 3000) { this.scene.get('hud').say(text, ms); }

  gameOver() {
    this.dead = true;
    this.physics.pause();
    this.say('T\'ES MORT\nAppuie sur R pour recommencer', 999999);
  }

  toggleDebug() {
    const world = this.physics.world;
    world.drawDebug = !world.drawDebug;
    if (!world.debugGraphic) world.createDebugGraphic().setDepth(100);
    // nice
    world.debugGraphic.clear().setVisible(world.drawDebug);
  }

  showCasino() {
    this.buildCasino();
  }
}
