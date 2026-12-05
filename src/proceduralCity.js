// La même graine est utilisée par tous les joueurs : le réseau suppose une carte identique.
export const CITY_SEED = 0x475441;
const WIDTH = 71;
const HEIGHT = 59;

const LANDMARKS = [
  [6, 2, 'P'], [11, 2, 'C'], [20, 2, 'H'],
  [8, 4, 'p'], [19, 4, 'N'], [27, 4, 'p'], [31, 4, '$'],
  [7, 8, '1'], [19, 8, '2'], [30, 8, 'S'],
  [6, 9, 'g'], [9, 9, 'T'], [18, 9, 'p'], [28, 9, 'F'],
  [20, 11, 'C'], [30, 11, 'H'],
  [6, 13, 'O'], [28, 13, 'p'], [16, 14, '$'], [16, 16, 'p'],
  [21, 17, 'M'], [21, 18, '$'], [28, 18, 'R'],
  [9, 20, 'C'], [30, 20, 'B'],
  [6, 22, 'p'], [18, 22, 'X'], [20, 22, '+'], [30, 22, 'V'], [33, 22, 'K'],
  [5, 27, 'D'], [9, 27, '$'], [17, 27, 'p'], [19, 27, 'G'], [30, 27, 'p'],
  [8, 29, 'C'],
];

export function generateCity(seed = CITY_SEED) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('La graine de la ville doit être un entier de 0 à 4294967295.');
  }
  let state = seed;
  const random = (max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 0x100000000 * max);
  };
  const grid = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1 ? '#' : '.'));
  const buildings = [];
  const parkSites = [];
  for (const top of [4, 13, 22, 31, 40, 49]) {
    for (const left of [4, 15, 26, 37, 48, 59]) {
      if (top > 22 || left > 26) parkSites.push(`${left},${top}`);
    }
  }
  for (let i = parkSites.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [parkSites[i], parkSites[j]] = [parkSites[j], parkSites[i]];
  }
  const parks = new Set(parkSites.slice(0, 4));

  for (const top of [4, 13, 22, 31, 40, 49]) {
    for (const left of [4, 15, 26, 37, 48, 59]) {
      for (let y = top; y < top + 6; y++) {
        for (let x = left; x < left + 8; x++) grid[y][x] = ',';
      }

      const newPark = parks.has(`${left},${top}`);
      if ((top === 13 && left === 15) || newPark) {
        for (let y = top; y < top + 6; y++) {
          for (let x = left; x < left + 8; x++) grid[y][x] = '"';
        }
        const lakeX = left + 3 + random(2), lakeY = top + 2 + random(2);
        for (let y = lakeY; y < lakeY + 2; y++) {
          for (let x = lakeX; x < lakeX + 2; x++) grid[y][x] = '~';
        }
        if (newPark) {
          grid[top + 1][left + 2] = 't';
          grid[top + 1][left + 5] = 't';
          grid[top + 4][left + 1] = 'p';
        }
        continue;
      }

      const startX = left + 1 + random(2);
      const endX = left + 5 + random(2);
      const startY = top + 1 + random(2);
      const endY = top === 4 ? top + 4 : top + 3 + random(2);
      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) grid[y][x] = '#';
      }
      if (top !== 4 || left > 26) buildings.push({ startX, endX, endY });
      if (top > 22 || left > 26) {
        grid[top][left + 2] = 'p';
        if ((top + left) % 3 === 0) grid[top - 1][left + 3] = 'C';
      }
    }
  }

  for (const [x, y, symbol] of LANDMARKS) grid[y][x] = symbol;
  for (let i = buildings.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [buildings[i], buildings[j]] = [buildings[j], buildings[i]];
  }
  const firstType = random(2);
  buildings.slice(0, 17).forEach(({ startX, endX, endY }, index) => {
    const candidates = [];
    for (let x = startX + 1; x < endX; x++) {
      if (grid[endY][x] === '#' && grid[endY + 1][x] === ',') candidates.push(x);
    }
    if (!candidates.length) throw new Error('Bâtiment sans emplacement de porte accessible.');
    grid[endY][candidates[random(candidates.length)]] = (index + firstType) % 2 ? '1' : '2';
  });
  return grid.map((row) => row.join('')).join('\n');
}
