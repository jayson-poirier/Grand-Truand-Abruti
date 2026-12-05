import Arcade from './Arcade.js';

// Borne ClassiCube (clone open source de Minecraft Classic) : public/classicube/.
export default class ClassiCubeArcade extends Arcade {
  static sprite = 'arcade_classicube_cabinet';
  static symbol = 'W';
  static game = {
    url: './classicube/index.html',
    colors: { body: 0x1f3a1a, top: 0x5b3a1e, marquee: 0x7ec850, screen1: 0x7ec850, screen2: 0x8b5a2b, neon: 0x00e0ff },
    start: 'Un monde en cubes ! Casse, pose, construis.',
    end: 'Retour en ville. Les blocs ont l\'air ben plates à côté.',
  };
}
