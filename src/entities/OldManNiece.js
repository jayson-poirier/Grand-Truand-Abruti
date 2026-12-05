import MissionNpc from '../missions/MissionNpc.js';
import MissionGiver from './MissionGiver.js';
import PoliceCar from './PoliceCar.js';

// Suite de la mission du vieux : sa nièce veut une auto-patrouille... REPEINTE.
// Se débloque une fois la mission du vieux (M) réussie.
export default class OldManNiece extends MissionNpc {
  static sprite = 'womangreen_stand';
  static symbol = 'F';
  static title = 'La nièce du vieux';

  offer() {
    const oldMan = this.scene.entities.getChildren().find((e) => e instanceof MissionGiver);
    if (oldMan && oldMan.step < 2) return this.scene.say('La nièce : « Mon oncle, le vieux, a une job pour toi avant. »');
    this.goal = 'Vole une auto-patrouille, repeins-la (S) et ramène-la ici';
    this.begin('La nièce : « Une voiture de police, c\'est trop voyant.\nRepeins-en une à l\'atelier et amène-la-moi. 800 $. »');
  }

  tick() {
    const car = this.scene.player.car;
    if (!(car instanceof PoliceCar) || this.distanceTo(car) > 200) return;
    if (car.texture.key === 'police_car') {
      if (!this.warned) this.scene.say('La nièce : « Elle est encore bleu et blanc ! Va à l\'atelier de peinture. »');
      this.warned = true;
      return;
    }
    this.succeed(800, 'La nièce : « Méconnaissable ! Mon oncle va être fier. »');
  }

  cleanup() {
    this.warned = false;
  }
}
