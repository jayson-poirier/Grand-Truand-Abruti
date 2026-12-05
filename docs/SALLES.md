# Salles (intérieurs de bâtiments)

Avant, foncer dans n'importe quel bâtiment menait au casino. Maintenant, chaque bâtiment
peut avoir une **porte**, et chaque porte mène à **sa salle** (casino, arcade, etc.).

## Comment ça marche

| Fichier | Rôle |
|---|---|
| `src/rooms/Rooms.js` | Gestionnaire : charge toutes les salles et gère `enterRoom` / `exitRoom`. **Rien à modifier ici.** |
| `src/rooms/<salle>.js` | Une salle = un fichier (carte, tuiles, textures, symboles locaux). Chargé automatiquement. |
| `src/entities/Door.js` | La porte générique (panneau, texture, entrée en marchant dedans ou avec **E**). |
| `src/entities/<Salle>Door.js` | 3 lignes : le symbole de la porte et l'id de la salle. |
| `src/entities/CasinoExit.js` | La sortie `e`, qui marche dans **toutes** les salles : retour en ville devant la porte. |

La ville générée place aussi des portes de casinos et d'arcades sur des bâtiments choisis
par la graine. Dans `LANDMARKS` de `src/proceduralCity.js`, placer une porte sur le **bord** d'un bâtiment, du côté du trottoir.
Le sol sous la porte devient du trottoir, ce qui fait une ouverture dans le mur.

Convention : **les chiffres sont des portes**.

| Symbole | Porte vers |
|---|---|
| `1` | casino (`src/rooms/casino.js`, carte dans `src/CasinoMap.js`) |
| `2` | salle d'arcade (`src/rooms/arcade.js`) |

## Ajouter une salle en 3 étapes

Exemple : un bar.

1. Créer `src/rooms/bar.js` :

   ```js
   import Pedestrian from '../entities/Pedestrian.js';

   export default {
     id: 'bar',                 // utilisé par la porte
     name: 'BAR',               // texte du panneau au-dessus de la porte
     tiles: {                   // tuiles propres à la salle (au minimum ',' : le sol sous les entités par défaut)
       '#': { image: 'building', wall: true },
       '.': { image: 'road' },
       ',': { image: 'sidewalk' },
     },
     symbols: { b: Pedestrian },   // optionnel : symboles valables seulement dans cette salle
     createTextures(scene) {},     // optionnel : textures dessinées à la main
     enterMessage: 'Bienvenue au bar !',   // optionnel
     map: `
   #########
   #.......#
   #..b.b..#
   #...Pe..#
   #########
   `,
   };
   ```

   La carte doit contenir un `P` (où le joueur apparaît) et un `e` (la sortie).

2. Créer `src/entities/BarDoor.js` :

   ```js
   import Door from './Door.js';

   export default class BarDoor extends Door {
     static symbol = '3';      // prochain chiffre libre
     static room = 'bar';      // = id de la salle
     static color = 0x3a7bd4;  // couleur de la porte
   }
   ```

3. Dans `LANDMARKS` de `src/proceduralCity.js`, ajouter `[x, y, '3']` au bord d'un bâtiment. C'est tout.

## Symboles locaux (`symbols`)

Les symboles des entités sont globaux et il en manque : `D` est à la fois le dealer de munitions et le proprio du casino. Dans une salle, `symbols`
a priorité sur les symboles globaux. Le casino l'utilise pour `D` (proprio).
Une entité utilisée seulement dans une salle peut donc avoir `static symbol = null` et être déclarée
uniquement dans le `symbols` de sa salle : aucun conflit possible.

## Détails techniques

- `GameScene.buildMap(map, tiles, symbols)` et `GameScene.changeMap(map, { tiles, symbols, spawn })`
  acceptent maintenant des tuiles et des symboles par carte. `spawn` place le joueur ailleurs que sur le `P`.
- En sortant, le joueur revient sur la case libre (trottoir) voisine de la porte.
- En multijoueur, chaque porte agit seulement sur le joueur local ; les autres restent dans leur salle ou en ville.
- Après un changement de salle, les portes ignorent le joueur pendant 1 s (pas d'aller-retour en boucle).
- `scene.buildCasino()` / `scene.exitCasino()` existent encore (appelés par `CasinoExit`) et passent par le gestionnaire.
- Comme avant, la ville est reconstruite au retour : les voitures, piétons et objets réapparaissent.
