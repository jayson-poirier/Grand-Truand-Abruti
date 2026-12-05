import CasinoMachine from './CasinoMachine.js';

const cardName = (card) => ({ 1: 'A', 11: 'V', 12: 'D', 13: 'R' })[card] ?? String(card);

function handTotal(hand) {
  let total = hand.reduce((sum, card) => sum + Math.min(card, 10), 0);
  let aces = hand.filter((card) => card === 1).length;
  while (aces > 0 && total + 10 <= 21) { total += 10; aces--; }
  return total;
}

export default class BlackjackMachine extends CasinoMachine {
  static sprite = 'casino_blackjack';
  static symbol = 'b';
  static label = 'BLACKJACK';

  constructor(scene, x, y) {
    super(scene, x, y);
    scene.input.keyboard.on('keydown-SPACE', this.stand, this);
    scene.input.keyboard.on('keydown-ESC', this.abandon, this);
    this.once('destroy', () => {
      scene.input.keyboard.off('keydown-SPACE', this.stand, this);
      scene.input.keyboard.off('keydown-ESC', this.abandon, this);
    });
  }

  static draw(graphics) {
    graphics.fillStyle(0x4e2c14).fillRoundedRect(2, 8, 60, 48, 10);
    graphics.lineStyle(3, 0xffd24a).strokeRoundedRect(2, 8, 60, 48, 10);
    graphics.fillStyle(0x167b42).fillRoundedRect(6, 12, 52, 40, 8);
    graphics.fillStyle(0xffffff).fillRoundedRect(15, 20, 14, 21, 2).fillRoundedRect(34, 20, 14, 21, 2);
    graphics.fillStyle(0xd52f3f).fillCircle(22, 30, 3).fillCircle(41, 30, 3);
  }

  onInteract(player) {
    if (!this.round) {
      if (!this.takeBet(player)) return;
      this.round = {
        player,
        deck: Array.from({ length: 52 }, (_, i) => i % 13 + 1),
        hand: [],
        dealer: [],
      };
      this.drawCard(this.round.hand);
      this.drawCard(this.round.dealer);
      this.drawCard(this.round.hand);
      this.drawCard(this.round.dealer);
      if (handTotal(this.round.hand) === 21 || handTotal(this.round.dealer) === 21) {
        this.finishRound(true);
      } else {
        this.showHand();
      }
      return;
    }
    if (this.round.player !== player) return;
    this.drawCard(this.round.hand);
    const total = handTotal(this.round.hand);
    if (total >= 21) this.finishRound(false);
    else this.showHand();
  }

  onUpdate() {
    if (!this.round) return;
    const player = this.round.player;
    if (!player.active || player.car || this.distanceTo(player) >= 90) {
      this.abandon();
    }
  }

  stand() {
    if (!this.round || !this.scene.started || this.scene.dead) return;
    const player = this.round.player;
    if (!player.active || player.car || this.distanceTo(player) >= 90) this.abandon();
    else this.finishRound(false);
  }

  abandon() {
    if (!this.round || !this.scene.started || this.scene.dead) return;
    this.round = null;
    this.scene.say('Blackjack : partie abandonnée, mise perdue.');
  }

  drawCard(hand) {
    const deck = this.round.deck;
    hand.push(deck.splice(Math.floor(Math.random() * deck.length), 1)[0]);
  }

  showHand() {
    const { hand, dealer } = this.round;
    this.scene.say(`BLACKJACK : ${hand.map(cardName).join(' ')} (${handTotal(hand)})\nCroupier : ${cardName(dealer[0])} ?\nE : tirer   ESPACE : rester\nÉCHAP : abandonner (mise perdue)`, 15000);
  }

  finishRound(natural) {
    const { player, hand, dealer } = this.round;
    const playerTotal = handTotal(hand);
    if (!natural && playerTotal <= 21) {
      while (handTotal(dealer) < 17) this.drawCard(dealer);
    }
    const dealerTotal = handTotal(dealer);
    const playerNatural = hand.length === 2 && playerTotal === 21;
    const dealerNatural = dealer.length === 2 && dealerTotal === 21;
    let payout = 0;
    if (playerTotal <= 21) {
      if (playerNatural && !dealerNatural) payout = 25;
      else if (!dealerNatural && (dealerTotal > 21 || playerTotal > dealerTotal)) payout = 20;
      else if (playerTotal === dealerTotal && playerNatural === dealerNatural) payout = 10;
    }
    player.money += payout;
    const outcome = payout === 10 ? 'Égalité : mise rendue.' : payout ? `Gain : ${payout} $` : 'Perdu !';
    this.scene.say(`BLACKJACK : ${hand.map(cardName).join(' ')} (${playerTotal})\nCroupier : ${dealer.map(cardName).join(' ')} (${dealerTotal})\n${outcome}`, 7000);
    this.round = null;
  }
}
