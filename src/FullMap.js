import * as Phaser from 'phaser';
import MAP, { TILES } from './map.js';
import { TILES as CASINO_TILES } from './CasinoMap.js';
import { MISSION_MARKER, GOAL_MARKER } from './missions/markers.js';

// Carte complète style GTA : touche M (ou clic sur la minimap) pour ouvrir, M / Échap / clic pour fermer.
// Scène autonome par-dessus le jeu et le HUD : le jeu est mis en pause pendant que la carte est ouverte.

const TILE = 64;
const MINIMAP = { x: 1280 - 216, y: 16, w: 200, h: 150 };   // même position que la minimap de GameScene
const AREA = { w: 1200, h: 600, top: 80 };                  // espace disponible pour dessiner la carte

const GROUND = { '#': 0x6b6b75, '~': 0x2f6fd6, '.': 0x2b2b2b, ',': 0xa8a8a8, '"': 0x3f9a3f };

// Marqueurs : symbole de l'entité → couleur et rayon (les piétons et les voitures civiles ne sont pas affichés).
const MARKERS = {
  M: { color: 0xffd23f, r: 9, label: 'Mission' },
  S: { color: 0xc061ff, r: 9, label: 'Peinture' },
  K: { color: 0xff3b3b, r: 5, label: 'Police' },
  B: { color: 0x3b7bff, r: 6, label: 'Auto-patrouille' },
  $: { color: 0x4cff6a, r: 4, label: 'Argent' },
  '+': { color: 0xff7ad9, r: 4, label: 'Soin' },
  g: { color: 0xffa13b, r: 4, label: 'Munitions' },
};

export default class FullMap extends Phaser.Scene {
  constructor() { super({ key: 'fullmap', active: true }); }

  create() {
    this.isOpen = false;
    this.closing = false;

    // Zone invisible sur la minimap : un clic ouvre la carte.
    this.add.zone(MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h).setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.open());

    // Tout le contenu de la carte, caché par défaut.
    this.panel = this.add.container(0, 0).setVisible(false);
    const backdrop = this.add.rectangle(0, 0, 1280, 720, 0x000000, 0.85).setOrigin(0).setInteractive();
    const terrain = this.terrain = this.add.graphics();
    this.drawMap(MAP);
    this.markers = this.add.graphics();
    const style = { fontFamily: 'monospace', fontSize: 32, color: '#ffffff', stroke: '#000000', strokeThickness: 6 };
    const title = this.add.text(640, 36, 'CARTE', style).setOrigin(0.5);
    const help = this.add.text(640, 700, 'M / Échap / clic pour fermer', { ...style, fontSize: 18, strokeThickness: 4 }).setOrigin(0.5);
    this.panel.add([backdrop, terrain, this.markers, title, help, ...this.legend(style)]);

    // Fermeture au relâchement du clic, pour que le joueur ne tire pas une balle en reprenant le jeu.
    backdrop.on('pointerdown', () => { this.closing = true; });
    this.input.on('pointerup', () => { if (this.closing) this.close(); });

    this.input.keyboard.on('keydown-M', () => (this.isOpen ? this.close() : this.open()));
    this.input.keyboard.on('keydown-ESC', () => this.close());
  }

  // La carte active (la ville ou le casino) : redessinée quand on change de carte.
  drawMap(map) {
    const rows = map.trim().split('\n');
    const cols = rows[0].length;
    this.tiles = map === MAP ? TILES : CASINO_TILES;
    this.scale_ = Math.min(AREA.w / cols, AREA.h / rows.length);
    this.offX = (1280 - cols * this.scale_) / 2;
    this.offY = AREA.top + (AREA.h - rows.length * this.scale_) / 2;
    this.drawTerrain(this.terrain.clear(), rows);
    this.drawnMap = map;
  }

  drawTerrain(g, rows) {
    const s = this.scale_;
    const TILES = this.tiles;
    rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      // Sous une entité, le sol est celui de la case à gauche (comme GameScene.buildMap).
      let ground = ch;
      if (!TILES[ground]) ground = TILES[row[tx - 1]] && !TILES[row[tx - 1]].wall ? row[tx - 1] : ',';
      g.fillStyle(GROUND[ground] ?? 0x000000).fillRect(this.offX + tx * s, this.offY + ty * s, Math.ceil(s), Math.ceil(s));
    }));
    g.lineStyle(3, 0xffffff).strokeRect(this.offX, this.offY, rows[0].length * s, rows.length * s);
  }

  legend(style) {
    const items = [{ color: 0xffff00, label: 'Toi' }, ...Object.values(MARKERS), MISSION_MARKER, GOAL_MARKER,
      { color: 0xff3b3b, label: 'Pizzeria' }, { color: 0xffa13b, label: 'Livraison' }];
    const g = this.add.graphics();
    const texts = items.map((item, i) => {
      const x = 30, y = 120 + i * 30;
      g.fillStyle(item.color).fillCircle(x, y, 7);
      return this.add.text(x + 16, y, item.label, { ...style, fontSize: 16, strokeThickness: 4 }).setOrigin(0, 0.5);
    });
    return [g, ...texts];
  }

  toMap(x, y) {
    return { x: this.offX + (x / TILE) * this.scale_, y: this.offY + (y / TILE) * this.scale_ };
  }

  open() {
    const game = this.scene.get('game');
    if (this.isOpen || !game.started || game.dead || this.scene.get('kart')?.running) return;   // pas de carte de la ville sur le circuit
    this.isOpen = true;
    this.closing = false;
    if (!game.net) this.scene.pause('game');   // en multi, le monde continue pour les autres
    if (this.drawnMap !== game.currentMap) this.drawMap(game.currentMap);
    this.panel.setVisible(true);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.closing = false;
    this.panel.setVisible(false);
    this.scene.resume('game');
  }

  update(time) {
    if (!this.isOpen) return;
    const game = this.scene.get('game');
    const g = this.markers.clear();

    for (const e of game.entities.getChildren()) {
      // marqueur par symbole, sinon celui de l'entité (missions : `mapMarker`, null = aucun)
      const m = e.active && e.visible && (MARKERS[e.constructor.symbol] ?? (e.mapMarker !== undefined ? e.mapMarker : e.constructor.mapMarker));
      if (!m) continue;
      const p = this.toMap(e.x, e.y);
      g.fillStyle(0x000000).fillCircle(p.x, p.y, m.r + 2);
      g.fillStyle(m.color).fillCircle(p.x, p.y, m.r);
    }

    // Le joueur : un triangle jaune qui pointe dans sa direction et qui clignote.
    const player = game.player;
    const p = this.toMap(player.x, player.y);
    const a = player.car ? player.car.rotation : player.rotation;
    const pt = (angle, r) => [p.x + Math.cos(a + angle) * r, p.y + Math.sin(a + angle) * r];
    const alpha = 0.6 + 0.4 * Math.sin(time / 120);
    g.fillStyle(0x000000).fillCircle(p.x, p.y, 13);
    g.fillStyle(0xffff00, alpha).fillTriangle(...pt(0, 14), ...pt(2.5, 10), ...pt(-2.5, 10));
  }
}
