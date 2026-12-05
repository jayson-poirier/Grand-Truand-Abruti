import * as Phaser from 'phaser';
import MAP from '../map.js';
import { SIDEWALKS, nearest, pickFar, toPx } from '../missions/places.js';
import Pizzeria from './Pizzeria.js';
import PizzaDrop from './PizzaDrop.js';
import PizzaScooter from './PizzaScooter.js';

// MODE LIVREUR DE PIZZA — touche P pour commencer ou arrêter son quart de travail.
//   1. Passe à la pizzeria (à pied ou en véhicule) : les pizzas sont chargées toutes seules.
//   2. Livre chaque pizza à son anneau orange. Plus c'est vite, plus le pourboire est gros.
//      En retard, la pizza est froide : le client paye presque rien.
//   3. Tout est livré ? Retourne à la pizzeria : la tournée suivante a plus de pizzas et moins de temps.
// La flèche orange en haut de l'écran pointe vers la prochaine adresse (marche aussi en 3D).
// Tout se règle dans RULES. Scène autonome : rien à changer dans GameScene.js.
export const RULES = {
  shopTile: [10, 4],            // case de map.js près de laquelle on installe la pizzeria (sur un trottoir)
  pizzasPerTrip: (level) => Math.min(2 + level, 5),
  minDistance: 600,             // une adresse est au moins à cette distance de la pizzeria
  spacing: 300,                 // et à cette distance des autres adresses de la tournée
  seconds: (distance, i, level) => (20 + distance / 45 + i * 12) * Math.max(0.6, 1 - 0.08 * (level - 1)),
  basePay: 30,                  // payé à chaque livraison à temps
  tipMax: 30,                   // pourboire maximal (livraison instantanée)
  latePay: 10,                  // pizza froide
  pickupRadius: 100,
  dropRadius: 110,
  customers: ['Mme Tremblay', 'M. Gagnon', 'Ti-Guy', 'Mamie Lise', 'Le maire', 'Josée', 'Rudolph', 'Le Père Noël', 'Un lutin affamé'],
};

const STYLE = { fontFamily: 'monospace', fontSize: 18, color: '#ffd9a0', stroke: '#000000', strokeThickness: 5 };

export default class PizzaMode extends Phaser.Scene {
  constructor() { super({ key: 'pizza', active: true }); }

  create() {
    this.on = false;
    this.orders = [];
    this.shop = nearest(SIDEWALKS, toPx(...RULES.shopTile));

    this.panel = this.add.text(16, 112, '', STYLE).setVisible(false);
    this.arrow = this.add.graphics().setPosition(640, 92).setVisible(false);
    this.arrow.fillStyle(0x000000).fillTriangle(0, -24, 16, 15, -16, 15);
    this.arrow.fillStyle(0xffa13b).fillTriangle(0, -18, 11, 11, -11, 11);
    this.arrowText = this.add.text(640, 118, '', { ...STYLE, fontSize: 15, color: '#ffffff' }).setOrigin(0.5, 0).setVisible(false);

    this.input.keyboard.on('keydown-P', () => this.toggle());
  }

  get game_() { return this.scene.get('game'); }
  inCity(g) { return !g.currentMap || g.currentMap === MAP; }

  // ---------- début / fin du quart de travail ----------
  toggle() {
    const g = this.game_;
    if (this.on) return this.stop('Fin du quart de travail ! Total gagné : ' + this.earned + ' $');
    if (!g.started || g.dead) return;
    if (!this.inCity(g)) return g.say('Sors d\'ici pour livrer des pizzas !');
    Object.assign(this, { on: true, level: 1, earned: 0, delivered: 0, orders: [] });
    this.ensureWorld(g);
    this.spawnScooter(g);
    g.say('🍕 MODE LIVREUR DE PIZZA !\nVa chercher les pizzas à la pizzeria (flèche orange). P pour arrêter.', 5000);
    g.sound.play('confirmation_001', { volume: 0.5 });
  }

  stop(text) {
    this.on = false;
    for (const order of this.orders) order.marker?.destroy();
    this.orders = [];
    if (this.pizzeria?.active) this.pizzeria.destroy();
    if (this.scooter?.active && !this.scooter.driver) this.scooter.destroy();   // on garde celui qu'on conduit
    this.panel.setVisible(false);
    this.arrow.setVisible(false);
    this.arrowText.setVisible(false);
    if (text) this.game_.say(text, 4000);
  }

  // La pizzeria et les anneaux disparaissent quand GameScene change de carte : on les recrée au retour.
  ensureWorld(g) {
    if (!this.pizzeria?.active) this.pizzeria = new Pizzeria(g, this.shop.x, this.shop.y);
    for (const order of this.orders) if (!order.marker?.active) order.marker = new PizzaDrop(g, order.x, order.y);
  }

  spawnScooter(g) {
    if (this.scooter?.active && !this.scooter.wrecked) return;
    if (g.player.car) return;   // déjà en véhicule
    this.scooter = new PizzaScooter(g, this.shop.x + 70, this.shop.y);
  }

  // ---------- tournée ----------
  loadPizzas(g) {
    const count = RULES.pizzasPerTrip(this.level);
    const names = Phaser.Utils.Array.Shuffle([...RULES.customers]);
    for (let i = 0; i < count; i++) {
      let spot = pickFar(SIDEWALKS, this.shop, RULES.minDistance);
      for (let tries = 0; tries < 30 && this.orders.some((o) => Math.hypot(o.x - spot.x, o.y - spot.y) < RULES.spacing); tries++) {
        spot = pickFar(SIDEWALKS, this.shop, RULES.minDistance);
      }
      const total = RULES.seconds(Math.hypot(spot.x - this.shop.x, spot.y - this.shop.y), i, this.level);
      this.orders.push({ ...spot, total, timeLeft: total, name: names[i % names.length], marker: new PizzaDrop(g, spot.x, spot.y) });
    }
    g.say(count + ' pizzas chargées ! Livre-les avant qu\'elles refroidissent.', 4000);
    g.sound.play('confirmation_001', { volume: 0.5 });
  }

  deliver(g, order) {
    const late = order.timeLeft <= 0;
    const pay = late ? RULES.latePay : RULES.basePay + Math.round(RULES.tipMax * order.timeLeft / order.total);
    g.player.money += pay;
    this.earned += pay;
    this.delivered++;
    order.marker?.destroy();
    this.orders.splice(this.orders.indexOf(order), 1);
    g.sound.play('coin');
    const said = late ? 'Elle est froide… bon, voilà 10 $.' : 'Miam ! Merci, garde le change.';
    let text = order.name + ' : « ' + said + ' »  +' + pay + ' $';
    if (!this.orders.length) {
      this.level = Math.min(this.level + 1, 5);
      text += '\nTournée finie ! Retourne à la pizzeria (niveau ' + this.level + ').';
    }
    g.say(text, 4000);
  }

  talkAtShop() {
    const g = this.game_;
    if (!this.on) return g.say('Le pizzaiolo : « Appuie sur P si tu veux livrer pour moi ! »');
    g.say(this.orders.length ? 'Le pizzaiolo : « Qu\'est-ce que tu fais ici ? Les clients attendent ! »' : 'Le pizzaiolo : « Approche, les pizzas sont prêtes ! »');
  }

  // ---------- à chaque image ----------
  update(time, delta) {
    const g = this.game_;
    if (!this.on) return;
    if (!g.player || g.dead || !g.started) return this.stop(g.dead ? 'Livraison annulée…' : null);

    const hidden = this.scene.get('fullmap')?.isOpen;
    if (!this.inCity(g)) {   // dans le casino : le chrono est en pause
      this.panel.setText('🍕 LIVREUR — en pause (sors pour continuer)').setVisible(!hidden);
      this.arrow.setVisible(false);
      this.arrowText.setVisible(false);
      return;
    }
    this.ensureWorld(g);

    const who = g.player.car ?? g.player;
    const dist = (p) => Math.hypot(p.x - who.x, p.y - who.y);
    if (!g.sys.isPaused()) {
      const dt = delta / 1000;
      if (!this.orders.length && dist(this.shop) < RULES.pickupRadius) {
        this.spawnScooter(g);
        this.loadPizzas(g);
      }
      for (const order of [...this.orders]) {
        order.timeLeft -= dt;
        if (dist(order) < RULES.dropRadius) this.deliver(g, order);
      }
    }

    // panneau
    const lines = ['🍕 LIVREUR  •  Niveau ' + this.level + '  •  ' + this.delivered + ' livrées  •  +' + this.earned + ' $'];
    if (!this.orders.length) lines.push('→ Va chercher les pizzas à la pizzeria');
    for (const order of this.orders) {
      const clock = order.timeLeft > 0 ? Math.ceil(order.timeLeft) + ' s' : 'FROIDE';
      lines.push('• ' + order.name + ' : ' + clock + '   (' + Math.round(dist(order) / 64) + ' cases)');
    }
    lines.push('P : arrêter');
    this.panel.setText(lines.join('\n')).setVisible(!hidden);

    // flèche GPS : vers l'adresse la plus proche, ou la pizzeria
    const target = this.orders.length ? this.orders.reduce((a, b) => (dist(a) < dist(b) ? a : b)) : this.shop;
    const angle = Math.atan2(target.y - who.y, target.x - who.x);
    const view = this.scene.get('view3d');
    const rotation = view?.showing ? angle - view.world.yaw : angle + Math.PI / 2;   // 3D : « en haut » = devant soi
    this.arrow.setRotation(rotation).setVisible(!hidden);
    this.arrowText.setText(Math.round(dist(target) / 64) + ' cases').setVisible(!hidden);
  }
}
