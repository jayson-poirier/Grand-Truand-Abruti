import * as Phaser from 'phaser';
import World3D from './World3D.js';

// Bascule 2D ↔ 3D : bouton en haut de l'écran ou touche V. Le choix est retenu (localStorage).
// En 3D : caméra à la 3e personne par-dessus l'épaule.
//   - clic dans le jeu = la souris est capturée et tourne la caméra (Échap pour la libérer) ;
//   - flèches gauche/droite = tourner sans souris ;
//   - WASD avance par rapport à la caméra, on tire vers le viseur.
// La minimap, le HUD et la carte (M) restent en 2D par-dessus. Aucun changement dans Player.js.
const STORAGE = 'gta-view';

export default class View3D extends Phaser.Scene {
  constructor() { super({ key: 'view3d', active: true }); }

  create() {
    this.world = new World3D(this.game);
    this.on3d = localStorage.getItem(STORAGE) === '3d';
    this.wasShowing = false;

    this.button = this.add.text(640, 14, '', {
      fontFamily: 'monospace', fontSize: 22, color: '#ffffff', backgroundColor: '#000000aa',
      padding: { x: 10, y: 4 },
    }).setOrigin(0.5, 0).setInteractive({ useHandCursor: true });

    // Clic : on met le jeu en pause pendant que le bouton est enfoncé, pour que le joueur ne tire pas.
    this.button.on('pointerdown', () => {
      if (this.scene.isActive('game')) { this.scene.pause('game'); this.heldGame = true; }
      this.pressed = true;
    });
    this.input.on('pointerup', () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.toggle();
      if (this.heldGame) { this.scene.resume('game'); this.heldGame = false; }
    });
    this.input.keyboard.on('keydown-V', () => this.toggle());
    this.arrows = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN');

    // Viseur au milieu de l'action
    this.crosshair = this.add.graphics().setVisible(false);
    this.crosshair.lineStyle(3, 0x000000, 0.8).strokeCircle(0, 0, 9);
    this.crosshair.lineStyle(2, 0xffffff, 1).strokeCircle(0, 0, 9).fillStyle(0xffffff).fillCircle(0, 0, 2);
    this.hint = this.add.text(640, 690, 'Clique pour viser à la souris  •  Échap pour libérer  •  ← → pour tourner', {
      fontFamily: 'monospace', fontSize: 16, color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setVisible(false);

    this.setupMouseLook();
    this.refreshButton();
  }

  // ---------- souris capturée (pointer lock) ----------
  setupMouseLook() {
    const canvas = this.game.canvas;
    this.onMouseDown = (event) => {
      if (!this.showing || document.pointerLockElement === canvas) return;
      // pas de capture sur le bouton 2D/3D ni sur la minimap (coordonnées du jeu)
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * this.game.config.width;
      const y = (event.clientY - rect.top) / rect.height * this.game.config.height;
      if (y < 60 || (x > 1050 && y < 180) || this.scene.get('fullmap')?.isOpen) return;
      canvas.requestPointerLock?.();
    };
    this.onMouseMove = (event) => {
      if (!this.showing || document.pointerLockElement !== canvas) return;
      const s = this.world.config.camera.mouseSensitivity;
      this.world.look(event.movementX * s, event.movementY * s);
    };
    canvas.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mousemove', this.onMouseMove);
    this.events.once('shutdown', () => {
      canvas.removeEventListener('mousedown', this.onMouseDown);
      document.removeEventListener('mousemove', this.onMouseMove);
    });
  }

  toggle() {
    this.on3d = !this.on3d;
    localStorage.setItem(STORAGE, this.on3d ? '3d' : '2d');
    this.refreshButton();
  }

  refreshButton() {
    this.button.setText(this.on3d ? '▣ 2D  (V)' : '◆ 3D  (V)');
  }

  update(time, delta) {
    const game = this.scene.get('game');
    const camera = game.cameras?.main;
    const player = game.player;
    if (!player || !camera) return;
    const dt = delta / 1000;

    // Visée : en 3D, le joueur vise tout droit dans la direction de la caméra.
    if (!camera.aim3dPatched) {
      const flat = camera.getWorldPoint.bind(camera);
      camera.getWorldPoint = (x, y, out = new Phaser.Math.Vector2()) =>
        (this.showing ? this.world.aimPoint(game.player, out) : flat(x, y, out));
      camera.aim3dPatched = true;
    }

    this.showing = this.on3d && game.started;   // l'écran titre reste en 2D
    if (this.showing && !this.wasShowing) this.world.yaw = player.car ? player.car.rotation : player.rotation;
    this.wasShowing = this.showing;
    camera.setVisible(!this.showing);
    this.world.setVisible(this.showing);
    const locked = document.pointerLockElement === this.game.canvas;
    if (!this.showing || this.scene.get('fullmap')?.isOpen) {
      if (locked) document.exitPointerLock();
      this.crosshair.setVisible(false);
      this.hint.setVisible(false);
      return;
    }

    // flèches : tourner / regarder sans souris
    const c = this.world.config.camera;
    const turn = (this.arrows.RIGHT.isDown - this.arrows.LEFT.isDown) * c.keyTurnSpeed * dt;
    const tilt = (this.arrows.DOWN.isDown - this.arrows.UP.isDown) * c.keyTurnSpeed * 0.5 * dt;
    if (turn || tilt) this.world.look(turn, tilt);

    // À pied : WASD bouge par rapport à la caméra (W = devant). Player.js a donné une vitesse
    // « écran » (W = haut) ; on la fait tourner avant la prochaine étape de physique.
    if (!player.car && !game.dead && !game.sys.isPaused()) {
      const v = player.body.velocity;
      const a = this.world.yaw + Math.PI / 2;
      const cos = Math.cos(a), sin = Math.sin(a);
      v.set(v.x * cos - v.y * sin, v.x * sin + v.y * cos);
      player.rotation = this.world.yaw;   // le personnage regarde où vise la caméra
    }

    this.world.sync(game, dt);
    this.world.render();

    // viseur : là où les balles vont (devant le joueur, à hauteur d'arme)
    const aim = !player.car && this.world.project(
      player.x + Math.cos(this.world.yaw) * 400, 24, player.y + Math.sin(this.world.yaw) * 400,
    );
    this.crosshair.setVisible(!!aim);
    if (aim) this.crosshair.setPosition(aim.x, aim.y);
    this.hint.setVisible(!locked && !player.car);
  }
}
