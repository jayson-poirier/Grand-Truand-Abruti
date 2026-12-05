import Entity from '../Entity.js';

// La pizzeria : on y passe (à pied ou en véhicule) pour charger les pizzas. Créée par PizzaMode.js.
export default class Pizzeria extends Entity {
  static net = 'local';
  static sprite = 'pizzeria';

  mapMarker = { color: 0xff3b3b, r: 11, label: 'Pizzeria' };

  constructor(scene, x, y) {
    Pizzeria.makeTexture(scene);
    super(scene, x, y);
    this.setDepth(-5);   // un tapis au sol, sous les gens et les voitures
  }

  static makeTexture(scene) {
    if (scene.textures.exists('pizzeria')) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {   // plancher en damier
      ctx.fillStyle = (i + j) % 2 ? '#f4f4f4' : '#d62828';
      ctx.fillRect(i * 8, j * 8, 8, 8);
    }
    ctx.fillStyle = '#e8a33d';                                       // la pizza
    ctx.beginPath(); ctx.arc(32, 36, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7d354';
    ctx.beginPath(); ctx.arc(32, 36, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b3261e';
    for (const [x, y] of [[24, 30], [38, 28], [30, 42], [42, 40], [22, 42]]) { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#1b1b1b';                                       // l'enseigne
    ctx.fillRect(0, 0, 64, 15);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PIZZA', 32, 12);
    scene.textures.addCanvas('pizzeria', canvas);
  }

  onInteract() {
    this.scene.scene.get('pizza')?.talkAtShop();
  }
}
