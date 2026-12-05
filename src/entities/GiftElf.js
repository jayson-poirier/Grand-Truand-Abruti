import MissionNpc from '../missions/MissionNpc.js';
import Gift from '../missions/Gift.js';
import { ROADS, pickFar } from '../missions/places.js';

// Mission « Livreur du pôle Nord » : ramasse les 5 cadeaux tombés du traîneau, puis reviens voir le lutin.
export default class GiftElf extends MissionNpc {
  static sprite = 'robot1_stand';
  static symbol = 'N';
  static title = 'Livreur du pôle Nord';
  static badge = '🎁';

  gifts = [];
  found = 0;

  offer() {
    this.found = 0;
    this.gifts = [];
    const spots = [];
    for (let i = 0; i < 5; i++) {
      // cadeaux éparpillés : loin du lutin et loin les uns des autres
      let spot = pickFar(ROADS, this, 500);
      for (let tries = 0; tries < 20 && spots.some((s) => Math.hypot(s.x - spot.x, s.y - spot.y) < 400); tries++) spot = pickFar(ROADS, this, 500);
      spots.push(spot);
      const gift = new Gift(this.scene, spot.x, spot.y);
      gift.owner = this;
      this.gifts.push(gift);
    }
    this.updateGoal();
    this.begin('Le lutin : « Le traîneau a échappé 5 cadeaux !\nRamasse-les en 90 secondes (M pour la carte). »', 90);
  }

  giftFound() {
    this.found++;
    this.updateGoal();
    if (this.found === 5) this.scene.say('Tous les cadeaux ! Retourne voir le lutin.');
  }

  updateGoal() {
    this.goal = this.found < 5 ? 'Cadeaux : ' + this.found + ' / 5' : 'Retourne voir le lutin !';
  }

  tick() {
    const player = this.scene.player;
    if (this.found === 5 && this.distanceTo(player) < 140) this.succeed(500, 'Le lutin : « Noël est sauvé ! Ho ho ho ! »');
  }

  cleanup() {
    for (const gift of this.gifts) if (gift.active) gift.destroy();
    this.gifts = [];
  }
}
