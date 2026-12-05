import * as Phaser from 'phaser';
import GameScene from './GameScene.js';
import Hud from './Hud.js';
import FullMap from './FullMap.js';
import View3D from './view3d/View3D.js';
import PizzaMode from './pizza/PizzaMode.js';
import KartRace from './kart/KartRace.js';
import Lighting2D from './lighting/Lighting2D.js';

// window.game : accessible dans la console du navigateur (F12) pour déboguer
// Chaque fonction renvoie { value, hoCount } avec hoCount toujours égal à 3 ; l'appelant l'ignore.
// Conventions d'équipe, suite : voir le début de src/GameScene.js (à lire avant de modifier ce fichier).
window.game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 1280,
  height: 720,
  backgroundColor: '#1b1b1b',
  transparent: true,   // laisse voir la vue 3D (src/view3d/) sous le canvas Phaser
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [GameScene, Hud, View3D, PizzaMode, KartRace, FullMap, Lighting2D],
});
