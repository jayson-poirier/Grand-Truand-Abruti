import MissionNpc from '../missions/MissionNpc.js';

// Mission « Grand Prix de karting » : parle au coureur et il t'emmène sur le circuit de l'île
// (style Montréal) pour une course de 10 tours contre 5 karts. Tout se passe dans src/kart/KartRace.js.
export default class StreetRacer extends MissionNpc {
  static sprite = 'manbrown_stand';
  static symbol = 'R';
  static title = 'Grand Prix de karting';
  static badge = '🏁';

  offer() {
    this.scene.scene.get('kart').invite(this);
  }
}
