import * as Phaser from 'phaser';
import MAP, { TILES } from '../map.js';

// Outils de lieux, calculés à partir de map.js : ils suivent la carte même si l'équipe la modifie.
const TILE = 64;
const ROWS = MAP.trim().split('\n');

export const toPx = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
const toTile = (p) => ({ tx: Math.floor(p.x / TILE), ty: Math.floor(p.y / TILE) });

// Le sol d'une case : sous une entité, c'est la case de gauche (comme GameScene.buildMap).
export function ground(tx, ty) {
  const row = ROWS[ty];
  if (!row || tx < 0 || tx >= row.length) return '#';
  if (TILES[row[tx]]) return row[tx];
  const left = row[tx - 1];
  return TILES[left] && !TILES[left].wall ? left : ',';
}

function tilesOf(ch) {
  const list = [];
  ROWS.forEach((row, ty) => [...row].forEach((_, tx) => { if (ground(tx, ty) === ch) list.push(toPx(tx, ty)); }));
  return list;
}

export const ROADS = tilesOf('.');
export const SIDEWALKS = tilesOf(',');

const dist = (a, b) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);

// Une case au hasard de la liste, à au moins minDist pixels de « from ».
export function pickFar(list, from, minDist = 0) {
  const far = list.filter((p) => dist(p, from) >= minDist);
  return { ...Phaser.Utils.Array.GetRandom(far.length ? far : list) };
}

// La case de la liste la plus proche de « from » (en évitant celles trop près de « avoid »).
export function nearest(list, from, avoid = null, avoidDist = 0) {
  const ok = list.filter((p) => !avoid || dist(p, avoid) >= avoidDist);
  return { ...ok.reduce((best, p) => (dist(p, from) < dist(best, from) ? p : best), ok[0]) };
}

// La case la plus loin de « from » (à vol d'oiseau).
export function farthest(list, from) {
  return { ...list.reduce((best, p) => (dist(p, from) > dist(best, from) ? p : best), list[0]) };
}

// Chemin sur la route (cases « . ») entre deux points : liste de coins, en pixels.
export function roadPath(from, to) {
  const start = toTile(nearest(ROADS, from));
  const goal = toTile(nearest(ROADS, to));
  const key = (t) => t.tx + ',' + t.ty;
  const parent = new Map([[key(start), null]]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.tx === goal.tx && cur.ty === goal.ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { tx: cur.tx + dx, ty: cur.ty + dy };
      if (ground(next.tx, next.ty) !== '.' || parent.has(key(next))) continue;
      parent.set(key(next), cur);
      queue.push(next);
    }
  }
  const tiles = [];
  for (let t = goal; t; t = parent.get(key(t))) tiles.unshift(t);
  // on garde seulement les coins (changements de direction) et l'arrivée
  return tiles.filter((t, i) => {
    const prev = tiles[i - 1], next = tiles[i + 1];
    if (!prev || !next) return i > 0;
    return (t.tx - prev.tx) !== (next.tx - t.tx) || (t.ty - prev.ty) !== (next.ty - t.ty);
  }).map((t) => toPx(t.tx, t.ty));
}
