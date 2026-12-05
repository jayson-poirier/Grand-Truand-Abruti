import test from 'node:test';
import assert from 'node:assert/strict';
import { clipShadowToTile } from '../src/lighting/shadowGeometry.js';

test('building shadows are clipped to the floor tile they fall on', () => {
  const shadow = [
    { x: 40, y: 40 }, { x: 110, y: 40 },
    { x: 110, y: 110 }, { x: 40, y: 110 },
  ];
  const clipped = clipShadowToTile(shadow, 64, 64);
  assert.equal(clipped.length, 4);
  assert.deepEqual(new Set(clipped.map(({ x, y }) => `${x},${y}`)),
    new Set(['64,64', '110,64', '110,110', '64,110']));
  assert.deepEqual(shadow[0], { x: 40, y: 40 });
});

test('a shadow outside a tile leaves it unshaded', () => {
  assert.deepEqual(clipShadowToTile([
    { x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 },
  ], 64, 64), []);
});
