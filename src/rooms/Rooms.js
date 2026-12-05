import MAP, { TILES } from '../map.js';

// Gestionnaire de salles (intérieurs de bâtiments). Voir docs/SALLES.md.
// Chaque fichier src/rooms/*.js (sauf celui-ci) exporte par défaut une salle :
//   { id, name, map, tiles, symbols?, createTextures?, enterMessage? }
// Il est chargé automatiquement : rien à enregistrer ici.
const MODULES = import.meta.glob(['./*.js', '!./Rooms.js'], { eager: true });

export const ROOMS = Object.fromEntries(
  Object.values(MODULES).map((m) => m.default).filter((room) => room?.id).map((room) => [room.id, room]),
);

const COOLDOWN = 1000;   // ms pendant lesquelles les portes ignorent le joueur après un changement de salle

let readyAt = 0;

// La salle où est le joueur (null = la ville). Déduite de la carte affichée : reste juste après un restart.
export const currentRoom = (scene) => Object.values(ROOMS).find((room) => room.map === scene.currentMap) ?? null;
export const doorsReady = (scene) => scene.time.now >= (scene.roomReadyAt ?? 0);

// Entrer dans une salle. `from` = la porte (ou n'importe quoi avec x, y) : le joueur y reviendra en sortant.
export function enterRoom(scene, id, from = null) {
  const room = ROOMS[id];
  if (!room) throw new Error(`Salle inconnue « ${id} ». Salles connues : ${Object.keys(ROOMS).join(', ')}`);
  if (currentRoom(scene) === room || scene.casinoPending || !doorsReady(scene)) return;
  scene.player.roomReturnPos = from ? outside(scene.player, from) : null;
  room.createTextures?.(scene);
  scene.roomReadyAt = scene.time.now + COOLDOWN;
  scene.changeMap(room.map, { tiles: room.tiles, symbols: room.symbols });
  if (room.enterMessage) scene.say(room.enterMessage, 4000);
}

// Retourner en ville, devant la porte par laquelle on est entré.
export function exitRoom(scene) {
  if (scene.currentMap === MAP || scene.casinoPending) return;
  readyAt = scene.time.now + COOLDOWN;
  scene.changeMap(MAP, { tiles: TILES, spawn: scene.player.roomReturnPos ?? null });
  scene.player.roomReturnPos = null;
}

// La case libre (pas un mur) voisine de la porte la plus proche du joueur : le trottoir devant la porte.
const TILE = 64;
const ROWS = MAP.trim().split('\n');
const isFree = (tx, ty) => {
  const ch = ROWS[ty]?.[tx];
  return ch !== undefined && !(TILES[ch]?.wall);
};
function outside(player, door) {
  const tx = Math.floor(door.x / TILE), ty = Math.floor(door.y / TILE);
  const spots = [[0, 1], [0, -1], [1, 0], [-1, 0]]
    .filter(([dx, dy]) => isFree(tx + dx, ty + dy))
    .map(([dx, dy]) => ({ x: (tx + dx) * TILE + TILE / 2, y: (ty + dy) * TILE + TILE / 2 }));
  const dist = (p) => Math.hypot(p.x - player.x, p.y - player.y);
  return spots.sort((a, b) => dist(a) - dist(b))[0] ?? { x: player.x, y: player.y };
}
