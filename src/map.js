// LA CARTE DU JEU : 1 caractère = 1 case de 64 px.
//
// Terrain :  #  bâtiment (mur)   .  route   ,  trottoir   "  gazon   ~  eau (mur)
// Entités :  chaque fichier de src/entities/ choisit son caractère (static symbol).
//            P joueur   C voiture   B voiture de police   p piéton   K policier
//            $ argent   + soin      g munitions           M donneur de mission
//            S atelier de peinture   1 porte du casino   2 porte de l'arcade (voir docs/SALLES.md)
// Missions : T taxi   N lutin (cadeaux)   D dealer   V évasion   R course   O repo man
//            X chaos  G grand-papa        F nièce du vieux
// Arcades :  Z DOOM   W ClassiCube   Q Stunt Ride (voir src/entities/Arcade.js)
// Sous une entité, le sol est celui de la case à sa gauche.

// Caractère → image (nom du fichier dans bibliotheque/) et mur ou pas.
export const TILES = {
  '#': { image: 'building', wall: true },
  '~': { image: 'water', wall: true },
  '.': { image: 'road' },
  ',': { image: 'sidewalk' },
  '"': { image: 'grass' },
  'あ': {image: 'building'}
};

export default `
######################################
#....................................#
#.....P....C........H................#
#....................................#
#...,,,,p,,,...,,,,N,,,...,p,,,$,,...#
#...,######,...,######,...,######,...#
#...,######,...,######,...,######,...#
#...,######,...,######,...,######,...#
#...,##1###,...,###2##,...,###S##,...#
#...,,g,,T,,...,,,p,,,,...,,F,,,,,...#
#....................................#
#...................C.........H......#
#....................................#
#...,,O,,,,,...""""""""...,,p,,,,,...#
#...,######,..."$""""""...,######,...#
#...,######,..."""~~~""...,######,...#
#...,######,..."p"~~~""...,######,...#
#...,######,...""""""M"...,######,...#
#...,,,,,,,,...""""""$"...,,R,,,,,...#
#....................................#
#........C....................B......#
#....................................#
#...,,p,,,,,...,,,X,+,,...,,,,V,,K...#
#...,######,...,######,...,######,...#
#...,######,...,######,...,######,...#
#...,######,...,######,...,######,...#
#...,######,...,######,...,######,...#
#...,D,,,$,,...,,p,G,,,...,,,,p,,,...#
#....................................#
#.......C............................#
#....................................#
######################################
`;
