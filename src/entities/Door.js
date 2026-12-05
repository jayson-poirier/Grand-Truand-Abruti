import Entity from '../Entity.js';
import { ROOMS, enterRoom, doorsReady } from '../rooms/Rooms.js';

// Porte de bâtiment générique. Ne se place pas sur la carte elle-même (pas de symbole) :
// chaque salle a sa petite sous-classe (CasinoDoor, ArcadeDoor…) qui fixe `symbol` et `room`.
// Les portes de la ville sont placées dans proceduralCity.js.
// Le joueur entre en marchant dedans ou avec E.
export default class Door extends Entity {
  static net = 'local';
  static symbol = null;
  static room = null;        // id d'une salle de src/rooms/
  static color = 0x8a5a2b;   // couleur de la porte
  static sprite = 'door_tile';
  static net = 'local';      // chaque joueur entre dans la salle sur son propre écran

  constructor(scene, x, y) {
    const C = new.target;
    makeTexture(scene);
    super(scene, x, y);
    this.room = C.room;
    this.setTint(C.color);
    const label = ROOMS[C.room]?.name ?? C.room?.toUpperCase() ?? '???';
    this.sign = scene.add.text(x, y - 40, `${label} [E]`, {
      fontFamily: 'monospace', fontSize: 14, color: '#ffda54',
      backgroundColor: '#482030', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(11);
    this.once('destroy', () => this.sign.destroy());
  }

  enter() { enterRoom(this.scene, this.room, this); }

  onTouch(other) {
    if (other === this.scene.player && doorsReady(this.scene)) this.enter();
  }

  onInteract(player) {
    if (player === this.scene.player) this.enter();
  }
}

// Texture blanche (teintée par `color`) : cadre, panneaux et poignée.
function makeTexture(scene) {
  if (scene.textures.exists('door_tile')) return;
  const g = scene.add.graphics();
  g.fillStyle(0x555555).fillRect(0, 0, 64, 64);
  g.fillStyle(0xffffff).fillRect(8, 4, 48, 60);
  g.lineStyle(2, 0x999999).strokeRect(14, 10, 36, 20).strokeRect(14, 36, 36, 22);
  g.fillStyle(0x333333).fillCircle(46, 34, 3);
  g.generateTexture('door_tile', 64, 64);
  g.destroy();
}
