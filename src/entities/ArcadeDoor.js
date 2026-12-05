import Door from './Door.js';

// Porte de la salle d'arcade : '2' sur le bord d'un bâtiment dans map.js.
export default class ArcadeDoor extends Door {
  static symbol = '2';
  static room = 'arcade';
  static color = 0xff2bd6;
}
