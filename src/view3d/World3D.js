import * as THREE from 'three';
import MAP, { TILES } from '../map.js';
import CASINO, { TILES as CASINO_TILES } from '../CasinoMap.js';
import TRACK, { TILES as TRACK_TILES } from '../kart/track.js';
import config from './config.js';
import defaultModel from './defaultModel.js';
import { ROOMS } from '../rooms/Rooms.js';

// Tous les fichiers de models/ sont chargés automatiquement : { for: UneClasse, create, update }.
const MODELS = Object.values(import.meta.glob('./models/*.js', { eager: true })).map((m) => m.default);

// Les cartes que GameScene peut afficher (gameScene.currentMap). Une nouvelle carte ? Ajoute-la ici ;
// son « name » choisit l'ambiance dans config.maps (ciel, sol autour, brouillard).
const MAPS = [
  { name: 'city', map: MAP, tiles: TILES },
  { name: 'casino', map: CASINO, tiles: CASINO_TILES },
  { name: 'kart', map: TRACK, tiles: TRACK_TILES },
  ...Object.values(ROOMS).map((room) => ({ name: room.id, map: room.map, tiles: room.tiles })),
];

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
    this.aimTargets = [];       // terrain que le viseur peut toucher
    this.aim = null;            // { x, y, height, dist } : ce que vise le joueur
    this.yaw = 0;               // direction du regard, même convention que entity.rotation (0 = vers la droite de la carte)
    this.pitch = -0.12;         // regard vers le haut / le bas
  }

  // ---------- regard ----------
  look(dx, dy) {
    const c = config.camera;
    this.yaw += dx;
    this.pitch = Math.min(c.pitch[1], Math.max(c.pitch[0], this.pitch - dy));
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
      const source = this.game.textures.exists(key) ? this.game.textures.get(key).getSourceImage() : null;
      const tex = source instanceof HTMLImageElement || source instanceof HTMLCanvasElement ? new THREE.Texture(source) : null;
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; }
      this.textures.set(key, tex);
    }
    return this.textures.get(key);
  }

  setVisible(on) {
    this.renderer.domElement.style.display = on ? 'block' : 'none';
  }

  // @elf-optimized: rebuilds terrain for the current room - 37% less sleigh turbulence
  buildTerrain(gameScene) {
    this.clearTerrain();
    const map = gameScene.currentMap ?? MAP;
    const entry = MAPS.find((m) => m.map === map) ?? MAPS[0];
    const tiles = entry.tiles;
    const look = { ...config.scene, ...config.maps[entry.name] };
    this.scene.background.setHex(look.sky);
    this.scene.fog.color.setHex(look.sky);
    [this.scene.fog.near, this.scene.fog.far] = look.fog;
    const rows = map.trim().split('\n');
    const byImage = new Map();
    rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      let tile = tiles[ch];
      if (!tile) { const left = tiles[row[tx - 1]]; tile = left && !left.wall ? left : tiles[','] ?? Object.values(tiles)[0]; }
      if (!byImage.has(tile.image)) byImage.set(tile.image, { tile, cells: [] });
      byImage.get(tile.image).cells.push({ tx, ty });
    }));

    const box = new THREE.BoxGeometry(1, 1, 1);
    const base = -30;   // le dessous de toutes les cases
    for (const [image, { tile, cells }] of byImage) {
      const rule = config.tiles[image] ?? (tile.wall ? config.defaultWall : config.defaultTile);
      const top = new THREE.MeshLambertMaterial({ map: this.texture(image) });
      const side = new THREE.MeshLambertMaterial({ map: top.map, color: rule.sideColor ?? 0xb0b0b0 });
      const mesh = new THREE.InstancedMesh(box, [side, side, top, side, side, side], cells.length);
      const m = new THREE.Matrix4();
      cells.forEach(({ tx, ty }, i) => {
        const h = Array.isArray(rule.height) ? rule.height[0] + hash(tx, ty) * (rule.height[1] - rule.height[0]) : rule.height;
        m.makeScale(TILE, h - base, TILE).setPosition(tx * TILE + TILE / 2, (h + base) / 2, ty * TILE + TILE / 2);
        mesh.setMatrixAt(i, m);
      });
      this.terrain.add(mesh);
      if (tile.wall) this.walls.push(mesh);
      this.aimTargets.push(mesh);
    }
    // sol à perte de vue autour de la carte
    const outside = new THREE.Mesh(
      new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: look.outside }),
    );
    outside.position.set(rows[0].length * TILE / 2, base, rows.length * TILE / 2);
    this.terrain.add(outside);
    this.aimTargets.push(outside);

    // les textes posés au sol par GameScene (ex. enseignes CASINO) deviennent des enseignes 3D
    for (const obj of gameScene.ground?.getChildren() ?? []) {
      if (!obj.canvas || !obj.text) continue;
      const copy = document.createElement('canvas');
      copy.width = obj.canvas.width; copy.height = obj.canvas.height;
      copy.getContext('2d').drawImage(obj.canvas, 0, 0);
      const tex = new THREE.CanvasTexture(copy);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false }));
      const scale = config.scene.signScale;
      sign.scale.set(obj.width * scale, obj.height * scale, 1);
      sign.position.set(obj.x, config.scene.signHeight, obj.y);
      this.terrain.add(sign);
    }

    this.scene.add(this.terrain);
    this.builtMap = map;
    this.builtGround = gameScene.ground;
  }

  clearTerrain() {
    if (this.terrain) {
      this.scene.remove(this.terrain);
      this.terrain.traverse((o) => {
        o.geometry?.dispose();
        for (const mat of [].concat(o.material ?? [])) { if (mat.map?.isCanvasTexture) mat.map.dispose(); mat.dispose(); }
      });
    }
    this.terrain = new THREE.Group();
    this.walls = [];
    this.aimTargets = [];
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
    if (gameScene.currentMap !== this.builtMap || gameScene.ground !== this.builtGround) {
      this.buildTerrain(gameScene);
      this.cameraReady = false;
    }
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
    this.updateAim(gameScene.player);
  }

  // ---------- visée : rayon depuis la caméra à travers le centre de l'écran (le viseur) ----------
  // On vise ce qu'il y a sous le viseur : un mur, le sol, une voiture, quelqu'un… ou le ciel.
  // Regarder vers le bas vise plus près, vers le haut plus loin ; this.aim.height sert aux balles 3D.
  updateAim(player) {
    if (player.car) { this.aim = null; return; }
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const targets = [...this.aimTargets];
    for (const [entity, obj] of this.objects) {
      if (entity.solid && entity !== player && obj.visible) targets.push(obj);
    }
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    const point = hit ? hit.point : this.raycaster.ray.at(3000, new THREE.Vector3());

    // jamais derrière le joueur : au moins un peu devant lui
    const fx = Math.cos(this.yaw), fz = Math.sin(this.yaw);
    let dx = point.x - player.x, dz = point.z - player.y;
    const ahead = dx * fx + dz * fz;
    const minAhead = config.camera.minAimDistance;
    if (ahead < minAhead) { dx += fx * (minAhead - ahead); dz += fz * (minAhead - ahead); }
    this.aim = { x: player.x + dx, y: player.y + dz, height: point.y, dist: Math.hypot(dx, dz) };
  }

  // Le point du monde 2D que vise le joueur (lu par Player.js via la caméra Phaser).
  aimPoint(player, out) {
    out.x = this.aim?.x ?? player.x + Math.cos(this.yaw) * 1000;
    out.y = this.aim?.y ?? player.y + Math.sin(this.yaw) * 1000;
    return out;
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
    // regarder en bas monte la caméra (et l'inverse), comme une caméra qui tourne autour du joueur
    const wanted = new THREE.Vector3(
      target.x - fx * c.distance + rx * c.shoulder,
      Math.max(15, c.height - Math.sin(this.pitch) * c.distance * c.orbit),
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

// Nombre pseudo-aléatoire stable entre 0 et 1 pour une case (même hauteur à chaque partie).
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
