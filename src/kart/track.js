// Circuit de karting inspiré du circuit de l'île Notre-Dame (Montréal) : une île longue et mince,
// le S « Senna » à l'ouest, des chicanes au nord, l'épingle à l'est, la longue ligne droite
// du sud et la chicane finale (le « mur des champions ») juste avant la ligne de départ.
// La carte est générée à partir de la ligne centrale : modifie CENTER pour changer le tracé.

export const TILE = 64;
export const COLS = 84;
export const ROWS = 30;
const OFFSET = { x: 2, y: 2 };   // marge d'eau autour de l'île

// Ligne centrale en cases, dans le sens de la course (on part vers l'ouest sur la ligne droite du sud).
const CENTER = [
  [27, 20], [18, 20],                         // ligne des stands
  [12, 20], [8, 21],                          // virage 1 (gauche)
  [5, 19.5], [4, 16.5], [6, 13.5], [10, 12.5],   // virage 2 : le S Senna (épingle à droite)
  [15, 11], [19, 8.5],                        // montée vers le nord
  [22, 6], [25, 7], [28, 5],                  // virages 3-4 (chicane)
  [36, 5],                                    // virage 5
  [41, 6], [44, 8.5], [48, 8.5],              // virages 6-7 (chicane)
  [52, 6], [56, 6.5],                         // virages 8-9
  [67, 6], [72, 7.5],                         // ligne droite vers l'épingle
  [75, 10.5], [74, 14], [70, 15],             // virage 10 : l'épingle
  [60, 16.5], [46, 18],                       // ligne droite du casino
  [37, 18.5], [33, 16.5], [30, 18.5],         // chicane finale (virages 13-14)
];

export const START = { x: 26 + OFFSET.x, y: 20 + OFFSET.y };   // ligne d'arrivée (case), on roule vers l'ouest
export const HALF_WIDTH = 1.75;           // demi-largeur de la piste en cases

// Points de passage serrés (environ un par case) : servent aux tours, au classement et à l'IA.
function densify(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let s = 0; s < steps; s++) out.push({ x: ax + (bx - ax) * s / steps, y: ay + (by - ay) * s / steps });
  }
  return out;
}

// Lissage (Chaikin) pour arrondir les virages.
function smooth(points, passes = 2) {
  let pts = points;
  for (let p = 0; p < passes; p++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    pts = out;
  }
  return pts;
}

const LINE = densify(smooth(CENTER.map(([x, y]) => [x + OFFSET.x, y + OFFSET.y])));
// on commence la liste à la ligne d'arrivée
const startIndex = LINE.reduce((best, p, i) => (Math.hypot(p.x - START.x, p.y - START.y) < Math.hypot(LINE[best].x - START.x, LINE[best].y - START.y) ? i : best), 0);
export const WAYPOINTS = [...LINE.slice(startIndex), ...LINE.slice(0, startIndex)]
  .map((p) => ({ x: (p.x + 0.5) * TILE, y: (p.y + 0.5) * TILE }));

function distanceToLine(x, y) {
  let best = Infinity;
  for (let i = 0; i < LINE.length; i++) {
    const a = LINE[i], b = LINE[(i + 1) % LINE.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
  }
  return best;
}

// Cases du circuit : . asphalte, : vibreur, " gazon (ralentit), = mur de pneus, ~ eau (le bassin), | ligne d'arrivée.
export const TILES = {
  '.': { image: 'kart_asphalt' },
  ':': { image: 'kart_kerb' },
  '"': { image: 'kart_grass' },
  '=': { image: 'kart_barrier', wall: true },
  '~': { image: 'water' },
  '|': { image: 'kart_start' },
};

const rows = [];
for (let ty = 0; ty < ROWS; ty++) {
  let row = '';
  for (let tx = 0; tx < COLS; tx++) {
    const d = distanceToLine(tx, ty);
    const edge = tx === 0 || ty === 0 || tx === COLS - 1 || ty === ROWS - 1;
    if (edge) row += '~';
    else if (d <= HALF_WIDTH) row += tx === START.x && Math.abs(ty - START.y) < 3 ? '|' : '.';
    else if (d <= HALF_WIDTH + 0.7) row += ':';
    else if (d <= HALF_WIDTH + 1.6) row += '"';
    else if (d <= HALF_WIDTH + 2.6) row += '=';
    else if (d <= HALF_WIDTH + 5) row += '"';
    else row += '~';
  }
  rows.push(row);
}

export const TRACK = rows.join('\n');
export default TRACK;
