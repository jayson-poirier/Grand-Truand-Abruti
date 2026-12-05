import Entity from '../Entity.js';
import { ensureMissionTextures } from './textures.js';
import { GOAL_MARKER } from './markers.js';

// Un anneau de destination qui pulse (visible aussi sur la minimap et la carte complète).
export default class Checkpoint extends Entity {
  static sprite = 'mission_ring';

  mapMarker = GOAL_MARKER;
  pulse = 0;

  constructor(scene, x, y) {
    ensureMissionTextures(scene);
    super(scene, x, y);
    this.setDepth(-5);
  }

  onUpdate(dt) {
    this.pulse += dt * 4;
    this.setAlpha(0.6 + 0.4 * Math.sin(this.pulse)).setScale(1 + 0.08 * Math.sin(this.pulse));
  }
}
