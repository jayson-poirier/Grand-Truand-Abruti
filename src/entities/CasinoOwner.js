import Pedestrian from './Pedestrian.js';
import { openStory } from '../stories/StoryOverlay.js';
import trumpDate from '../stories/trumpDate.js';

export default class CasinoOwner extends Pedestrian {
  static sprite = 'casino_owner';
  static symbol = 'o';   // 'D' est le dealer de munitions

  constructor(scene, x, y) {
    if (!scene.textures.exists('casino_owner')) {
      const graphics = scene.add.graphics();
      graphics.fillStyle(0x171820).fillEllipse(10, 21, 14, 10).fillEllipse(10, 43, 14, 10);
      graphics.fillStyle(0x10264a).fillEllipse(29, 32, 50, 50);
      graphics.fillStyle(0x244b80).fillEllipse(30, 32, 44, 44);
      graphics.fillStyle(0xf4eee2).fillEllipse(43, 32, 31, 37);
      graphics.fillStyle(0xc72830).fillTriangle(38, 28, 38, 36, 57, 32);
      graphics.fillStyle(0x173968).fillEllipse(25, 9, 24, 13).fillEllipse(25, 55, 24, 13);
      graphics.fillStyle(0xe9a46e).fillCircle(33, 8, 5).fillCircle(33, 56, 5);
      graphics.fillStyle(0xe9a46e).fillCircle(34, 32, 14);
      graphics.fillStyle(0xe3aa29).fillEllipse(35, 32, 27, 25);
      graphics.fillStyle(0xffda49).fillEllipse(34, 30, 25, 20);
      graphics.lineStyle(2, 0xc68a1d).lineBetween(25, 28, 40, 23).lineBetween(27, 33, 45, 28);
      graphics.generateTexture('casino_owner', 64, 64);
      graphics.destroy();
    }
    super(scene, x, y);
    this.nameTag = scene.add.text(x, y - 45, 'DONALD TRUMP\nPROPRIÉTAIRE', {
      fontFamily: 'monospace', fontSize: 13, color: '#ffda54', align: 'center',
      backgroundColor: '#482030', padding: { x: 4, y: 2 },
    }).setOrigin(0.5).setDepth(11);
    this.once('destroy', () => this.nameTag.destroy());
  }

  onUpdate(dt) {
    super.onUpdate(dt);
    this.nameTag.setPosition(this.x, this.y - 45);
  }

  onTouch(other) {
    if (other.isWall) this.nextTurn = 0;
  }

  onInteract(player) {
    openStory(this.scene, player, trumpDate);
  }
}
