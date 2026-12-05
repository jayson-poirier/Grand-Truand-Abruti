import * as Phaser from 'phaser';
import MAP from '../map.js';
import TRACK from '../kart/track.js';
import { clipShadowToTile } from './shadowGeometry.js';

const TILE = 64;
const GLOW = 'lighting2d-glow';
const GLOW_SOURCES = {
  casino_slots: 0xffc971,
  casino_blackjack: 0xffcf80,
  arcade_doom_cabinet: 0xff65d5,
  arcade_classicube_cabinet: 0x70eaff,
};

export default class Lighting2D extends Phaser.Scene {
  constructor() { super({ key: 'lighting2d', active: true }); }

  create() {
    this.builtMap = null;
    this.builtGround = null;
    this.staticObjects = [];
    if (!this.textures.exists(GLOW)) {
      const texture = this.textures.createCanvas(GLOW, 256, 256);
      const context = texture.context;
      const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
      gradient.addColorStop(0, 'rgba(255,255,255,0.65)');
      gradient.addColorStop(0.35, 'rgba(255,255,255,0.22)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 256, 256);
      texture.refresh();
    }
    this.events.once('shutdown', () => this.clear());
  }

  clear() {
    for (const object of this.staticObjects) object.destroy();
    this.staticObjects = [];
    this.entityShadows?.destroy();
    this.entityShadows = null;
    this.sunlight = null;
  }

  rebuild(game) {
    this.clear();
    const shadows = game.add.graphics().setDepth(-9);
    this.staticObjects.push(shadows);
    this.entityShadows = game.add.graphics().setDepth(-8);
    if (game.currentMap === MAP || game.currentMap === TRACK) {
      this.sunlight = game.add.image(0, 0, GLOW)
        .setScrollFactor(0).setDisplaySize(2400, 1800)
        .setDepth(-9.5).setTint(0xffd9a0).setAlpha(0.35)
        .setBlendMode(Phaser.BlendModes.ADD);
      for (const camera of game.cameras.cameras.slice(1)) camera.ignore(this.sunlight);
      this.staticObjects.push(this.sunlight);
    }
    const walls = new Map();
    for (const wall of game.walls.getChildren()) {
      walls.set(`${Math.floor(wall.x / TILE)},${Math.floor(wall.y / TILE)}`, wall);
    }
    const hasWall = (x, y) => walls.has(`${x},${y}`);
    const cols = Math.ceil(game.worldW / TILE), rows = Math.ceil(game.worldH / TILE);

    for (const wall of walls.values()) {
      if (wall.texture.key === 'water') continue;
      const tx = Math.floor(wall.x / TILE), ty = Math.floor(wall.y / TILE);
      const x = tx * TILE, y = ty * TILE;
      const edges = [];
      if (!hasWall(tx, ty + 1)) edges.push([{ x, y: y + TILE }, { x: x + TILE, y: y + TILE }]);
      if (!hasWall(tx + 1, ty)) edges.push([{ x: x + TILE, y }, { x: x + TILE, y: y + TILE }]);
      for (const [a, b] of edges) {
        for (const length of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
          const dx = 42 * length, dy = 58 * length;
          const polygon = [a, b, { x: b.x + dx, y: b.y + dy }, { x: a.x + dx, y: a.y + dy }];
          const minX = Math.floor(Math.min(...polygon.map((p) => p.x)) / TILE);
          const maxX = Math.floor(Math.max(...polygon.map((p) => p.x)) / TILE);
          const minY = Math.floor(Math.min(...polygon.map((p) => p.y)) / TILE);
          const maxY = Math.floor(Math.max(...polygon.map((p) => p.y)) / TILE);
          shadows.fillStyle(0x101b30, 0.035);
          for (let cy = Math.max(0, minY); cy <= Math.min(rows - 1, maxY); cy++) {
            for (let cx = Math.max(0, minX); cx <= Math.min(cols - 1, maxX); cx++) {
              if (hasWall(cx, cy)) continue;
              const clipped = clipShadowToTile(polygon, cx * TILE, cy * TILE);
              if (clipped.length >= 3) shadows.fillPoints(clipped, true);
            }
          }
        }
      }
    }

    for (const entity of game.entities.getChildren()) {
      const color = GLOW_SOURCES[entity.texture?.key];
      if (!color) continue;
      const glow = game.add.image(entity.x, entity.y, GLOW)
        .setDepth(-8.5).setTint(color).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
      this.staticObjects.push(glow);
    }
    this.builtMap = game.currentMap;
    this.builtGround = game.ground;
  }

  update() {
    const game = this.scene.get('game');
    if (!game?.currentMap || !game.entities || !game.walls) return;
    if (game.currentMap !== this.builtMap || game.ground !== this.builtGround || !this.entityShadows?.active) {
      this.rebuild(game);
    }
    this.entityShadows.clear();
    for (const entity of game.entities.getChildren()) {
      if (!entity.active || !entity.visible || !entity.solid || entity.alpha <= 0) continue;
      const width = Math.min(110, Math.max(14, entity.displayWidth * 0.75));
      const height = Math.min(34, Math.max(7, entity.displayHeight * 0.28));
      const x = entity.x + 7, y = entity.y + 9;
      this.entityShadows.fillStyle(0x101b30, 0.08 * entity.alpha).fillEllipse(x, y, width * 1.4, height * 1.5);
      this.entityShadows.fillStyle(0x101b30, 0.18 * entity.alpha).fillEllipse(x, y, width, height);
    }
  }
}
