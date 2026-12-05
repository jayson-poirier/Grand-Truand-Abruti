import map, { TILES, createCasinoTextures } from '../CasinoMap.js';
import CasinoOwner from '../entities/CasinoOwner.js';

// Le casino : la carte et les tuiles restent dans src/CasinoMap.js.
export default {
  id: 'casino',
  name: 'CASINO',
  map,
  tiles: TILES,
  symbols: { o: CasinoOwner },   // proprio du casino
  createTextures: createCasinoTextures,
};
