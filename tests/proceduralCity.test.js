import test from 'node:test';
import assert from 'node:assert/strict';
import MAP from '../src/map.js';
import { CITY_SEED, generateCity } from '../src/proceduralCity.js';

const landmarks = {
  P: [[6, 2]], '1': [[7, 8]], '2': [[19, 8]], S: [[30, 8]],
  T: [[9, 9]], N: [[19, 4]], D: [[5, 27]], V: [[30, 22]],
  R: [[28, 18]], O: [[6, 13]], X: [[18, 22]], G: [[19, 27]],
  F: [[28, 9]], M: [[21, 17]],
};

test('city generation is deterministic and different seeds vary its layout', () => {
  assert.equal(MAP, generateCity(CITY_SEED));
  assert.equal(generateCity(123), generateCity(123));
  assert.notEqual(generateCity(123), generateCity(456));
  const doors = (map) => map.split('\n').flatMap((row, y) =>
    [...row].flatMap((tile, x) => tile === '1' || tile === '2' ? [`${tile}:${x},${y}`] : []));
  assert.notDeepEqual(doors(generateCity(123)), doors(generateCity(456)));
  const trees = (map) => map.split('\n').flatMap((row, y) =>
    [...row].flatMap((tile, x) => tile === 't' ? [`${x},${y}`] : []));
  assert.notDeepEqual(trees(generateCity(123)), trees(generateCity(456)));
  assert.ok(doors(MAP).some((door) => {
    const [x, y] = door.split(':')[1].split(',').map(Number);
    return x >= 38 && y >= 32;
  }));
  assert.throws(() => generateCity(-1), RangeError);
});

test('generated cities retain landmarks, accessible doors and connected streets', () => {
  for (let seed = 0; seed < 256; seed++) {
    const rows = generateCity(seed).split('\n');
    assert.equal(rows.length, 59);
    assert.ok(rows.every((row) => row.length === 71));
    for (const [symbol, positions] of Object.entries(landmarks)) {
      for (const [x, y] of positions) assert.equal(rows[y][x], symbol, `seed ${seed}: ${symbol}`);
    }
    for (const x of [7, 19, 30]) {
      assert.equal(rows[7][x], '#', `seed ${seed}: building behind entrance`);
      assert.equal(rows[9][x], ',', `seed ${seed}: access to entrance`);
    }
    const entrances = { 1: 0, 2: 0 };
    rows.forEach((row, y) => [...row].forEach((tile, x) => {
      if (tile !== '1' && tile !== '2') return;
      entrances[tile]++;
      assert.equal(rows[y - 1][x], '#', `seed ${seed}: door without a building`);
      assert.equal(rows[y + 1][x], ',', `seed ${seed}: door without a clear exit`);
    }));
    assert.ok(entrances[1] >= 9 && entrances[2] >= 9, `seed ${seed}: ${JSON.stringify(entrances)}`);
    const parks = [];
    for (const top of [4, 13, 22, 31, 40, 49]) {
      for (const left of [4, 15, 26, 37, 48, 59]) {
        const block = rows.slice(top, top + 6).map((row) => row.slice(left, left + 8)).join('');
        if (!block.includes('t')) continue;
        assert.equal([...block].filter((tile) => tile === 't').length, 2);
        assert.equal([...block].filter((tile) => tile === '~').length, 4);
        assert.ok(block.includes('"') && block.includes('p'), `seed ${seed}: incomplete park`);
        parks.push([left, top]);
      }
    }
    assert.equal(parks.length, 4, `seed ${seed}: four new parks`);

    const visited = new Set(['6,2']);
    const queue = [[6, 2]];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
        if (ny < 0 || ny >= rows.length || nx < 0 || nx >= rows[ny].length) continue;
        if ('#~'.includes(rows[ny][nx]) || visited.has(key)) continue;
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
    rows.forEach((row, y) => [...row].forEach((tile, x) => {
      if (!'#~'.includes(tile)) assert.ok(visited.has(`${x},${y}`), `seed ${seed}: inaccessible ${x},${y}`);
    }));

    const road = (x, y) => {
      const tile = rows[y]?.[x];
      return tile === '.' || (tile && !'#~,."'.includes(tile) && rows[y][x - 1] === '.');
    };
    const roads = new Set(['1,1']);
    const roadQueue = [[1, 1]];
    for (let i = 0; i < roadQueue.length; i++) {
      const [x, y] = roadQueue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
        if (!road(nx, ny) || roads.has(key)) continue;
        roads.add(key);
        roadQueue.push([nx, ny]);
      }
    }
    rows.forEach((row, y) => [...row].forEach((_, x) => {
      if (road(x, y)) assert.ok(roads.has(`${x},${y}`), `seed ${seed}: isolated road ${x},${y}`);
    }));
  }
});
