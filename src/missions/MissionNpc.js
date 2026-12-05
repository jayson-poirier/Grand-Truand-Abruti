import Entity from '../Entity.js';
import { setMissionText } from './missionHud.js';
import { MISSION_MARKER } from './markers.js';

// Base de tous les PNJ de mission (un seul fichier par mission dans src/entities/).
// Une sous-classe remplit : offer(player) pour démarrer, tick(dt) pendant la mission,
// cleanup() à la fin, et optionnellement idle(dt) quand rien ne roule.
// Une seule mission à la fois : scene.activeMission.

// Sons dont les missions ont besoin. GameScene charge un son seulement si son nom apparaît entre
// guillemets dans un AUTRE fichier (import.meta.glob exclut le fichier qui l'appelle) :
// 'wanted' n'était cité que dans GameScene.js, donc jamais chargé, et addWanted() plantait.
export const MISSION_SOUNDS = ['confirmation_001', 'error_001', 'coin', 'door', 'wanted'];
export default class MissionNpc extends Entity {
  static solid = true;
  static net = 'local';   // multijoueur : chaque joueur fait ses propres missions
  static mapMarker = MISSION_MARKER;
  static title = 'Mission';
  static badge = '!';

  running = false;
  timeLeft = 0;      // 0 = pas de chrono
  goal = '';         // ligne d'objectif affichée sous le titre

  constructor(scene, x, y) {
    super(scene, x, y);
    this.body.setImmovable(true);
    this.home = { x, y };
    this.badgeText = scene.add.text(x, y - 42, new.target.badge, {
      fontFamily: 'monospace', fontSize: 30, color: '#00e5ff', stroke: '#000000', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(30);
  }

  get missionBusy() {
    const current = this.scene.activeMission;
    return current && current !== this && current.running && current.active;
  }

  onInteract(player) {
    if (this.running) return this.talk(player);
    if (this.missionBusy) return this.scene.say('Finis ta mission en cours avant d\'en commencer une autre !');
    this.offer(player);
  }

  // ---------- à remplacer ----------
  offer(player) {}
  talk(player) { if (this.goal) this.scene.say(this.goal); }
  tick(dt) {}
  idle(dt) {}
  cleanup() {}

  // ---------- outils ----------
  begin(text, seconds = 0) {
    this.running = true;
    this.timeLeft = seconds;
    this.scene.activeMission = this;
    this.scene.say(text, 5000);
    this.scene.sound.play('confirmation_001', { volume: 0.5 });
  }

  succeed(money, text) {
    const player = this.scene.player;
    player.money += money;
    this.scene.say(text + '\nMission réussie ! +' + money + ' $', 4500);
    this.scene.sound.play('coin');
    this.end();
  }

  fail(text) {
    this.scene.say(text + '\nMission ratée.', 4500);
    this.scene.sound.play('error_001', { volume: 0.5 });
    this.end();
  }

  end() {
    this.running = false;
    if (this.scene.activeMission === this) this.scene.activeMission = null;
    setMissionText(this.scene, '');
    this.cleanup();
  }

  onUpdate(dt) {
    this.badgeText.setPosition(this.x, this.y - 42).setVisible(this.visible && !this.running);
    if (!this.running) return this.idle(dt);
    if (this.timeLeft > 0) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) return this.fail('Temps écoulé !');
    }
    this.tick(dt);
    if (!this.running) return;
    const clock = this.timeLeft > 0 ? '   ⏱ ' + Math.ceil(this.timeLeft) + ' s' : '';
    setMissionText(this.scene, '★ ' + this.constructor.title + clock + (this.goal ? '\n' + this.goal : ''));
  }

  destroy(fromScene) {
    this.badgeText?.destroy();
    super.destroy(fromScene);
  }
}
