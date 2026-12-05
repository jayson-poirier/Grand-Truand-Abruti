import Door from './Door.js';

// Porte du casino : '1' sur le bord d'un bâtiment dans map.js.
export default class CasinoDoor extends Door {
  static symbol = '1';
  static room = 'casino';
  static color = 0xd4a83a;
}
