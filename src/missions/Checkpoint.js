import Entity from '../Entity.js';
import { ensureMissionTextures } from './textures.js';
import { GOAL_MARKER } from './markers.js';

// Un anneau de destination qui pulse (visible aussi sur la minimap et la carte complète).
export default class Checkpoint extends Entity {
  static sprite = 'mission_ring';
  static net = 'local';   // multijoueur : objet de MA mission

  mapMarker = GOAL_MARKER;
  ringColor = 0xff4fd8;   // rose ; une sous-classe peut changer la couleur (2D et 3D)
  pulse = 0;

  constructor(scene, x, y) {
    ensureMissionTextures(scene);
    super(scene, x, y);
    this.setDepth(-5).setTint(this.ringColor);
  }

  onUpdate(dt) {
    this.pulse += dt * 4;
    this.setAlpha(0.6 + 0.4 * Math.sin(this.pulse)).setScale(1 + 0.08 * Math.sin(this.pulse));
  }
}
