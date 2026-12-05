import * as THREE from 'three';
import MAP, { TILES } from '../map.js';
import { ground } from '../missions/places.js';
import config from './config.js';
import defaultModel from './defaultModel.js';
import { detailedTileTextureKey } from '../mapTextures.js';

// Tous les fichiers de models/ sont chargés automatiquement : { for: UneClasse, create, update }.
const MODELS = Object.values(import.meta.glob('./models/*.js', { eager: true })).map((m) => m.default);

const TILE = 64;

// Le monde 3D : lit l'état du jeu Phaser (carte + entités) et le dessine avec three.js.
// La logique du jeu reste 100 % dans Phaser ; ceci n'est qu'une autre façon de regarder.
export default class World3D {
  constructor(game) {
    this.game = game;
    this.config = config;
    this.objects = new Map();   // entité Phaser → objet 3D
    this.textures = new Map();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = this.renderer.domElement;
    Object.assign(canvas.style, { position: 'fixed', pointerEvents: 'none', zIndex: 0, display: 'none' });
    game.canvas.parentNode.insertBefore(canvas, game.canvas);
    Object.assign(game.canvas.style, { position: 'relative', zIndex: 1 });   // le HUD Phaser reste par-dessus

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(config.scene.sky);
    this.scene.fog = new THREE.Fog(config.scene.sky, ...config.scene.fog);
    this.scene.add(new THREE.AmbientLight(0xffffff, config.scene.ambient));
    const sun = new THREE.DirectionalLight(0xffffff, config.scene.sun);
    sun.position.set(...config.scene.sunDirection);
    this.scene.add(sun);

    this.camera = new THREE.PerspectiveCamera(config.camera.fov, game.config.width / game.config.height, 1, 5000);
    this.raycaster = new THREE.Raycaster();
    this.walls = [];            // meshes qui bloquent la caméra (bâtiments)
    this.yaw = 0;               // direction du regard, même convention que entity.rotation (0 = vers la droite de la carte)
    this.pitch = -0.12;         // regard vers le haut / le bas
  }

  // ---------- regard ----------
  look(dx, dy) {
    const c = config.camera;
    this.yaw += dx;
    this.pitch = Math.min(c.pitch[1], Math.max(c.pitch[0], this.pitch - dy));
  }

  // Le point du monde 2D que vise le joueur : tout droit devant, dans la direction du regard.
  aimPoint(player, out) {
    out.x = player.x + Math.cos(this.yaw) * 1000;
    out.y = player.y + Math.sin(this.yaw) * 1000;
    return out;
  }

  // Un point 3D → coordonnées de l'écran du jeu (0–1280, 0–720), ou null s'il est derrière la caméra.
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    return { x: (v.x + 1) / 2 * this.game.config.width, y: (1 - v.y) / 2 * this.game.config.height };
  }

  // Une image Phaser (déjà chargée par GameScene) → texture three.js
  texture(key) {
    if (!this.textures.has(key)) {
      const detailedKey = detailedTileTextureKey(key);
      const textureKey = this.game.textures.exists(detailedKey) ? detailedKey : key;
      const source = this.game.textures.exists(textureKey) ? this.game.textures.get(textureKey).getSourceImage() : null;
      const tex = source instanceof HTMLImageElement || source instanceof HTMLCanvasElement ? new THREE.Texture(source) : null;
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; }
      this.textures.set(key, tex);
    }
    return this.textures.get(key);
  }

  setVisible(on) {
    this.renderer.domElement.style.display = on ? 'block' : 'none';
    if (on && !this.terrain) this.buildTerrain();
  }

  // ---------- terrain : une InstancedMesh par type de case ----------
  buildTerrain() {
    this.terrain = new THREE.Group();
    const rows = MAP.trim().split('\n');
    const byChar = new Map();
    rows.forEach((row, ty) => [...row].forEach((_, tx) => {
      const ch = ground(tx, ty);
      if (!byChar.has(ch)) byChar.set(ch, []);
      byChar.get(ch).push({ tx, ty });
    }));
    const buildingHeights = buildingHeightMap(rows);

    const box = new THREE.BoxGeometry(1, 1, 1);
    const base = -30;   // le dessous de toutes les cases
    for (const [ch, cells] of byChar) {
      const rule = config.tiles[ch] ?? config.defaultTile;
      const topKey = ch === '#' ? 'building_roof' : TILES[ch]?.image;
      const sideKey = ch === '#' ? 'building' : TILES[ch]?.image;
      const top = new THREE.MeshLambertMaterial({ map: this.texture(topKey) });
      const side = new THREE.MeshLambertMaterial({
        map: this.texture(sideKey),
        color: ch === '#' ? 0xffffff : rule.sideColor ?? 0xb0b0b0,
      });
      const mesh = new THREE.InstancedMesh(box, [side, side, top, side, side, side], cells.length);
      const m = new THREE.Matrix4();
      cells.forEach(({ tx, ty }, i) => {
        const h = ch === '#'
          ? buildingHeights.get(`${tx},${ty}`)
          : Array.isArray(rule.height) ? rule.height[0] + hash(tx, ty) * (rule.height[1] - rule.height[0]) : rule.height;
        m.makeScale(TILE, h - base, TILE).setPosition(tx * TILE + TILE / 2, (h + base) / 2, ty * TILE + TILE / 2);
        mesh.setMatrixAt(i, m);
      });
      this.terrain.add(mesh);
      if (TILES[ch]?.wall) this.walls.push(mesh);
    }
    // sol à perte de vue autour de la ville
    const outside = new THREE.Mesh(
      new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: config.scene.outside }),
    );
    outside.position.set(rows[0].length * TILE / 2, base, rows.length * TILE / 2);
    this.terrain.add(outside);
    this.scene.add(this.terrain);
  }

  // ---------- entités ----------
  modelFor(entity) {
    for (let C = entity.constructor; C && C !== Object; C = Object.getPrototypeOf(C)) {
      const model = MODELS.find((mod) => [].concat(mod.for).includes(C));   // for: UneClasse ou [Classe1, Classe2]
      if (model) return model;
    }
    return defaultModel;
  }

  sync(gameScene, dt) {
    const seen = new Set();
    for (const entity of gameScene.entities.getChildren()) {
      if (!entity.active) continue;
      seen.add(entity);
      let obj = this.objects.get(entity);
      if (!obj) {
        const model = this.modelFor(entity);
        obj = model.create(this, entity);
        obj.userData.model = model;
        this.objects.set(entity, obj);
        this.scene.add(obj);
      }
      obj.position.set(entity.x, 0, entity.y);
      obj.rotation.y = -entity.rotation;
      obj.visible = entity.visible;
      obj.userData.model.update?.(this, obj, entity, dt);
    }
    for (const [entity, obj] of this.objects) {
      if (seen.has(entity)) continue;
      this.scene.remove(obj);
      this.objects.delete(entity);
    }

    this.followCamera(gameScene.player, dt);
  }

  // ---------- caméra 3e personne, par-dessus l'épaule ----------
  followCamera(player, dt) {
    const car = player.car;
    const c = car ? { ...config.camera, ...config.camera.car } : config.camera;
    if (car) {
      // en voiture, le regard se replace doucement derrière le char
      const diff = Math.atan2(Math.sin(car.rotation - this.yaw), Math.cos(car.rotation - this.yaw));
      this.yaw += diff * Math.min(1, c.follow * dt);
    }
    const target = car ?? player;
    const fx = Math.cos(this.yaw), fz = Math.sin(this.yaw);   // devant
    const rx = -fz, rz = fx;                                    // à droite
    const pivot = new THREE.Vector3(target.x, c.headHeight, target.y);
    const wanted = new THREE.Vector3(
      target.x - fx * c.distance + rx * c.shoulder,
      c.height,
      target.y - fz * c.distance + rz * c.shoulder,
    );

    // un mur entre le joueur et la caméra ? on avance la caméra devant le mur
    const toCam = wanted.clone().sub(pivot);
    const length = toCam.length();
    this.raycaster.set(pivot, toCam.normalize());
    this.raycaster.far = length;
    const hit = this.raycaster.intersectObjects(this.walls, false)[0];
    if (hit) wanted.copy(pivot).addScaledVector(toCam, Math.max(10, hit.distance - 12));
    this.raycaster.far = Infinity;

    if (!this.cameraReady) { this.camera.position.copy(wanted); this.cameraReady = true; }
    this.camera.position.lerp(wanted, hit ? 1 : c.smooth);
    const look = new THREE.Vector3(
      target.x + fx * c.lookAhead + rx * c.shoulder,
      c.headHeight + Math.tan(this.pitch) * c.lookAhead,
      target.y + fz * c.lookAhead + rz * c.shoulder,
    );
    this.camera.lookAt(look);
  }

  render() {
    const rect = this.game.canvas.getBoundingClientRect();
    const canvas = this.renderer.domElement;
    if (canvas.style.width !== rect.width + 'px' || canvas.style.left !== rect.left + 'px' || canvas.style.top !== rect.top + 'px') {
      this.renderer.setSize(rect.width, rect.height);
      Object.assign(canvas.style, { left: rect.left + 'px', top: rect.top + 'px' });
    }
    this.renderer.render(this.scene, this.camera);
  }

}

function buildingHeightMap(rows) {
  const heights = new Map();
  const visited = new Set();
  const height = rows.length;
  const width = rows[0].length;
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const start = `${x},${y}`;
      if (rows[y][x] !== '#' || visited.has(start)) continue;

      const cells = [];
      const pending = [[x, y]];
      let touchesBoundary = false;
      visited.add(start);
      while (pending.length) {
        const [cx, cy] = pending.pop();
        cells.push([cx, cy]);
        touchesBoundary ||= cx === 0 || cy === 0 || cx === width - 1 || cy === height - 1;
        for (const [dx, dy] of neighbors) {
          const nx = cx + dx, ny = cy + dy;
          const key = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || rows[ny][nx] !== '#' || visited.has(key)) continue;
          visited.add(key);
          pending.push([nx, ny]);
        }
      }

      const floors = Math.min(6, Math.floor(cells.length / 12) + 2);
      const buildingHeight = touchesBoundary ? 38 : 48 + floors * 14;
      for (const [cx, cy] of cells) heights.set(`${cx},${cy}`, buildingHeight);
    }
  }

  return heights;
}

// Nombre pseudo-aléatoire stable entre 0 et 1 pour une case (même hauteur à chaque partie).
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
