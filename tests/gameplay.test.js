import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

// Load the real Vite module graph, including eager entity/room discovery.
// Only the rendering engine is replaced; these checks do not require a GPU.
let vite;
let GameScene, Sync, Entity, Car, Door, rooms, World3D;
before(async () => {
  vite = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { noExternal: ['phaser'] },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'test-phaser',
      enforce: 'pre',
      resolveId(id) { if (id === 'phaser') return '\0test-phaser'; },
      load(id) {
        if (id !== '\0test-phaser') return;
        return `
          import { EventEmitter } from 'node:events';
          export class Scene {}
          class Sprite extends EventEmitter {
            constructor(scene, x, y, texture) {
              super(); Object.assign(this, { scene, x, y, texture: { key: texture }, width: 64, height: 64, active: true });
            }
            setDepth() { return this; }
            setVisible(value) { this.visible = value; return this; }
            setTexture(key) { this.texture.key = key; return this; }
            destroy() { this.active = false; this.emit('destroy'); }
          }
          export const Physics = { Arcade: { Sprite } };
          export const Math = {
            Distance: { Between: (x, y, a, b) => globalThis.Math.hypot(x-a, y-b) },
            Clamp: (x, a, b) => globalThis.Math.max(a, globalThis.Math.min(b, x)),
          };
        `;
      },
    }],
  });
  GameScene = (await vite.ssrLoadModule('/src/GameScene.js')).default;
  Sync = (await vite.ssrLoadModule('/src/net/Sync.js')).default;
  Entity = (await vite.ssrLoadModule('/src/Entity.js')).default;
  Car = (await vite.ssrLoadModule('/src/entities/Car.js')).default;
  Door = (await vite.ssrLoadModule('/src/entities/Door.js')).default;
  rooms = await vite.ssrLoadModule('/src/rooms/Rooms.js');
  World3D = (await vite.ssrLoadModule('/src/view3d/World3D.js')).default;
});
after(async () => { await vite?.close(); });

test('the full entity graph loads and room symbol overrides win', () => {
  const created = [];
  class Override {
    constructor(scene, x, y) { created.push({ x, y }); }
  }
  const scene = Object.create(GameScene.prototype);
  scene.player = {};
  scene.physics = { world: { setBounds() {} } };
  scene.walls = { create() { return { setDepth() { return this; } }; } };
  scene.ground = { add() {} };
  scene.add = { image() { return { setDepth() { return this; } }; } };
  const tiles = { ',': { image: 'custom-room-floor' } };
  scene.buildMap(',D', tiles, { D: Override });
  assert.deepEqual(created, [{ x: 96, y: 32 }]);
  assert.equal(scene.worldW, 128);
});

test('remote players cannot make the local player enter a door', () => {
  let entered = 0;
  const scene = { player: {}, time: { now: 1000 } };
  const door = { scene, enter() { entered++; } };
  Door.prototype.onTouch.call(door, { isPlayer: true });
  assert.equal(entered, 0);
  Door.prototype.onTouch.call(door, scene.player);
  assert.equal(entered, 1);
  assert.equal(Door.net, 'local');
});

test('door cooldown belongs to one game session', () => {
  assert.equal(rooms.doorsReady({ time: { now: 0 }, roomReadyAt: 1000 }), false);
  assert.equal(rooms.doorsReady({ time: { now: 0 } }), true);
});

test('snapshot entities are registered immediately and stale entities disappear', () => {
  const sync = Object.create(Sync.prototype);
  const entity = Object.create(Car.prototype);
  Object.assign(entity, {
    active: true, netId: 7, body: {},
    once() {}, destroy() { this.active = false; sync.byId.delete(7); },
  });
  sync.byId = new Map([[7, entity]]);
  sync.net = { isHost: false, hostId: 'host' };
  sync.scene = { player: {} };
  sync.applyLook = () => {};
  sync.onReady = () => {};
  sync.receiveSnapshot({ from: 'other-guest', e: [] });
  assert.equal(sync.byId.size, 1);
  sync.receiveSnapshot({ from: 'host', e: [] });
  assert.equal(sync.byId.size, 0);
  assert.equal(entity.active, false);
});

test('receiving a player exit frees the previous car', () => {
  const sync = Object.create(Sync.prototype);
  const car = { netId: 3 };
  const remote = { car, receive() {} };
  car.driver = remote;
  sync.remotes = new Map([['guest', remote]]);
  sync.byId = new Map([[3, car]]);
  sync.net = { isHost: false };
  sync.receiveState({ from: 'guest', car: null });
  assert.equal(car.driver, null);
  assert.equal(remote.car, null);
});

test('new snapshot objects are reused on the next snapshot', () => {
  const sync = Object.create(Sync.prototype);
  let created = 0;
  sync.net = { isHost: false, hostId: 'host' };
  sync.byId = new Map();
  sync.scene = {
    player: {}, entities: { add() {} },
    add: { existing() { created++; } },
    physics: { add: { existing(e) {
      e.body = { setCircle() {}, stop() {}, setImmovable() {} };
    } } },
  };
  sync.onReady = () => {};
  const snapshot = { from: 'host', e: [{ id: 5, c: 'Cash', x: 100, y: 200, r: 0, tex: 'cash', vis: 1 }] };
  sync.receiveSnapshot(snapshot);
  const cash = sync.byId.get(5);
  assert.ok(cash);
  sync.receiveSnapshot(snapshot);
  assert.equal(created, 1);
  assert.equal(sync.byId.get(5), cash);
});

test('personal vehicles do not emit shared-world release messages', () => {
  const sync = Object.create(Sync.prototype);
  sync.scene = { player: { car: { active: true } } };
  sync.net = { send() { assert.fail('local vehicle was sent over the network'); } };
  sync.myCar = null;
  sync.watchMyCar();
  sync.scene.player.car = null;
  sync.watchMyCar();
  assert.equal(sync.myCar, null);
});

test('a respawn detaches the vehicle and resets the physics body on the current map', () => {
  const scene = Object.create(GameScene.prototype);
  let position;
  const player = {
    money: 100,
    clearTint() { return this; }, setVisible(value) { this.visible = value; return this; },
    body: { reset(x, y) { position = [x, y]; } },
  };
  player.car = { exit() { player.car = null; } };
  scene.player = player;
  scene.spawn = { x: 500, y: 500 };
  scene.mapSpawn = { x: 96, y: 96 };
  scene.say = () => {};
  scene.respawn();
  assert.equal(player.car, null);
  assert.equal(player.visible, true);
  assert.equal(player.money, 75);
  assert.equal(player.body.enable, true);
  assert.deepEqual(position, [96, 96]);
});

test('3D arcade terrain uses the room tiles instead of city buildings', () => {
  const world = Object.create(World3D.prototype);
  const cells = [];
  world.clearTerrain();
  world.config = { scene: { signScale: 1, signHeight: 1 } };
  world.scene = { background: { setHex() {} }, fog: { color: { setHex() {} } }, add() {}, remove() {} };
  world.texture = (image) => { cells.push(image); return null; };
  world.buildTerrain({ currentMap: rooms.ROOMS.arcade.map, ground: { getChildren: () => [] } });
  assert.ok(cells.includes('arcade_wall'));
  assert.ok(cells.includes('arcade_floor'));
  assert.equal(cells.includes('building'), false);
});
