import MissionNpc from '../missions/MissionNpc.js';

// « Le dealer de munitions » : 20 balles pour 50 $, autant de fois que tu veux.
export default class AmmoDealer extends MissionNpc {
  static sprite = 'hitman1_stand';
  static symbol = 'D';
  static title = 'Dealer';
  static badge = '$';

  offer(player) {
    if (player.money < 50) return this.scene.say('Le dealer : « 20 balles pour 50 $. Reviens quand t\'as le cash. »');
    player.money -= 50;
    player.ammo += 20;
    this.scene.sound.play('coin');
    this.scene.say('Le dealer : « Tiens. On s\'est jamais vus. »  +20 balles');
  }
}
