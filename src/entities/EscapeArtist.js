import MissionNpc from '../missions/MissionNpc.js';

// Mission « Évasion 3 étoiles » : le PNJ te balance à la police (+3 étoiles).
// Perds toutes tes étoiles en 60 secondes : cache-toi ou passe à l'atelier de peinture (S).
export default class EscapeArtist extends MissionNpc {
  static sprite = 'survivor1_stand';
  static symbol = 'V';
  static title = 'Évasion 3 étoiles';

  offer() {
    this.scene.addWanted(3);
    this.goal = 'Perds toutes tes étoiles (atelier de peinture = S)';
    this.begin('L\'évadé : « J\'ai appelé les flics sur toi, hé hé.\nSème-les en 60 s et je te paye 400 $. »', 60);
  }

  tick() {
    if (this.scene.wanted === 0) this.succeed(400, 'L\'évadé : « T\'es un fantôme, mon ami. »');
  }
}
