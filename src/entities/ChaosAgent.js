import MissionNpc from '../missions/MissionNpc.js';

// Mission « Chaos contrôlé » : fais pour 1000 $ de dégâts en 45 secondes.
// Chaque point de vie perdu par une voiture, un piéton ou un policier vaut 5 $.
export default class ChaosAgent extends MissionNpc {
  static sprite = 'zoimbie1_stand';
  static symbol = 'X';
  static title = 'Chaos contrôlé';
  static badge = '💥';

  damage = 0;
  seen = new Map();   // entité → derniers points de vie connus

  offer() {
    this.damage = 0;
    this.seen.clear();
    this.goal = 'Dégâts : 0 / 1000 $';
    this.begin('Le zombie : « Casse tout. 1000 $ de dégâts en 45 s.\nJe te donne 500 $ pour le spectacle. »', 45);
  }

  countable(e) {
    return !e.isPlayer && !(e instanceof MissionNpc) && Number.isFinite(e.constructor.hp);
  }

  tick() {
    // nouvelles entités (ex. policiers qui arrivent) : on note leur vie de départ
    for (const e of this.scene.entities.getChildren()) {
      if (this.countable(e) && !this.seen.has(e)) this.seen.set(e, Math.max(0, e.hp));
    }
    for (const [e, last] of this.seen) {
      const hp = e.active ? Math.max(0, e.hp) : 0;
      if (hp < last) this.damage += last - hp;
      if (e.active) this.seen.set(e, hp);
      else this.seen.delete(e);
    }
    const dollars = Math.round(this.damage * 5);
    this.goal = 'Dégâts : ' + Math.min(dollars, 1000) + ' / 1000 $';
    if (dollars >= 1000) this.succeed(500, 'Le zombie : « Magnifique. Du grand art. »');
  }

  cleanup() {
    this.seen.clear();
  }
}
