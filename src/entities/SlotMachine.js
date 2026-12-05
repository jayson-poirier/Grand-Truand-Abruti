import CasinoMachine from './CasinoMachine.js';

export default class SlotMachine extends CasinoMachine {
  static sprite = 'casino_slots';
  static symbol = 's';
  static label = 'SLOTS';

  static draw(graphics) {
    graphics.fillStyle(0x8e2234).fillRoundedRect(4, 3, 56, 58, 6);
    graphics.lineStyle(3, 0xffd24a).strokeRoundedRect(4, 3, 56, 58, 6);
    graphics.fillStyle(0xffffff).fillRect(9, 20, 46, 22);
    graphics.fillStyle(0x222222).fillRect(23, 20, 2, 22).fillRect(39, 20, 2, 22);
    graphics.fillStyle(0xe63c3c).fillRect(13, 26, 7, 9).fillRect(29, 26, 7, 9).fillRect(45, 26, 7, 9);
    graphics.fillStyle(0xffd24a).fillCircle(32, 51, 4);
  }

  onInteract(player) {
    if (!this.takeBet(player)) return;
    const symbols = ['7', 'BAR', 'CERISE'];
    const reels = Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)]);
    let payout = 0;
    if (reels[0] === reels[1]) payout = reels[1] === reels[2] ? 50 : 10;
    player.money += payout;
    this.scene.say(`SLOTS : ${reels.join(' | ')}\n${payout ? `Gain : ${payout} $` : 'Perdu !'}`, 5000);
  }
}
