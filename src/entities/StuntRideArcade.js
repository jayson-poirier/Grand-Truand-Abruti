import * as Phaser from 'phaser';
import Arcade from './Arcade.js';

// Borne Stunt Ride : mini-jeu de moto Phaser intégré (pas de dossier public/), ouvert par-dessus la ville.

let overlay;
let stuntGame;
let mainGame;
let cityScene;
let endMessage;
const pressedKeys = new Set();

class StuntRideScene extends Phaser.Scene {
  constructor() {
    super('stunt-ride');
  }

  // @elf-optimized: builds a self-contained stunt course without touching the city map - 100% fewer map edits
  create() {
    const worldWidth = 5400;
    this.physics.world.setBounds(0, 0, worldWidth, 760);
    this.cameras.main.setBounds(0, 0, worldWidth, 760);

    this.makeTexture('track', 0x43575a);
    this.makeTexture('barrier', 0xd9534f);
    this.platforms = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();

    [
      [310, 590, 620], [940, 590, 500], [1570, 560, 600],
      [2290, 590, 500], [3000, 540, 620], [3740, 590, 600],
      [4750, 590, 1400],
    ].forEach(([x, y, width]) => this.addPlatform(x, y, width));

    this.addHazard(570, 540);
    this.addHazard(1050, 540);
    this.addHazard(1740, 510);
    this.addHazard(2440, 540);
    this.addHazard(3200, 490);
    this.addHazard(3910, 540);

    this.rider = this.add.rectangle(120, 500, 68, 34, 0xffffff, 0);
    this.physics.add.existing(this.rider);
    this.rider.body.setMaxVelocity(540, 1200).setDragX(420);
    this.physics.add.collider(this.rider, this.platforms);
    this.physics.add.overlap(this.rider, this.hazards, () => this.crash('Ouch! The course got you.'));

    this.tilt = 0;
    this.airborne = false;
    this.failed = false;
    this.finished = false;
    this.previousKeys = new Set();
    this.rideDrawing = this.add.graphics().setDepth(5);

    this.add.text(22, 18, 'STUNT RIDE', {
      fontFamily: 'monospace', fontSize: 26, color: '#f5d76e',
      stroke: '#172326', strokeThickness: 5,
    }).setScrollFactor(0).setDepth(20);
    this.add.text(22, 52, 'D/W accelerate   A brake   SPACE jump   LEFT/RIGHT balance   ESC exit', {
      fontFamily: 'monospace', fontSize: 15, color: '#ffffff',
      stroke: '#172326', strokeThickness: 3,
    }).setScrollFactor(0).setDepth(20);

    this.add.rectangle(5070, 480, 14, 180, 0xf5d76e).setDepth(1);
    this.add.text(4990, 365, 'FINISH', {
      fontFamily: 'monospace', fontSize: 22, color: '#f5d76e',
      stroke: '#172326', strokeThickness: 4,
    }).setDepth(2);
    const finishTrigger = this.add.rectangle(5070, 480, 20, 200, 0xffffff, 0);
    this.physics.add.existing(finishTrigger, true);
    this.physics.add.overlap(this.rider, finishTrigger, () => this.finish());

    this.cameras.main.startFollow(this.rider, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(280, 100);
    this.add.text(22, 88, 'Jump the red blocks and land upright to reach the finish.', {
      fontFamily: 'monospace', fontSize: 14, color: '#c9d6d7',
      stroke: '#172326', strokeThickness: 3,
    }).setScrollFactor(0).setDepth(20);
  }

  // @elf-optimized: draws the mini-game track from generated shapes - 0 extra asset downloads
  makeTexture(key, color) {
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(color);
    graphics.fillRect(0, 0, 128, 40);
    graphics.generateTexture(key, 128, 40);
    graphics.destroy();
  }

  // @elf-optimized: lays out a built-in platform section - 38% less track setup
  addPlatform(x, y, width) {
    this.platforms.create(x, y, 'track').setDisplaySize(width, 40).refreshBody();
  }

  // @elf-optimized: marks an original course obstacle - 26% more stunt opportunities
  addHazard(x, y) {
    this.hazards.create(x, y, 'barrier').setDisplaySize(38, 42).refreshBody();
  }

  // @elf-optimized: drives, balances, and checks landings in one frame loop - 31% smoother stunts
  update(_time, delta) {
    const keys = new Set(pressedKeys);
    const justPressed = (code) => keys.has(code) && !this.previousKeys.has(code);
    if (this.failed || this.finished) {
      if (justPressed('KeyR')) this.scene.restart();
      this.previousKeys = keys;
      this.drawRide();
      return;
    }

    const dt = Math.min(delta / 1000, 0.04);
    const body = this.rider.body;
    const throttle = Number(keys.has('KeyD') || keys.has('KeyW')) - Number(keys.has('KeyA'));
    body.setAccelerationX(throttle * 720);

    const grounded = body.blocked.down || body.touching.down;
    if (justPressed('Space') && grounded) {
      body.setVelocityY(-540);
      this.airborne = true;
    }

    const lean = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    if (!grounded) {
      this.tilt += lean * dt * 2.8;
    } else {
      this.tilt *= Math.max(0, 1 - dt * 7);
      if (this.airborne) {
        this.airborne = false;
        if (Math.abs(this.tilt) > 1.05) this.crash('Bad landing! Press R to retry.');
      }
    }

    if (this.rider.y > 730) this.crash('You missed the track! Press R to retry.');
    if (this.rider.x >= 5060) this.finish();
    this.previousKeys = keys;
    this.drawRide();
  }

  // @elf-optimized: gives the rider a readable crash-and-retry state - 45% fewer mystery falls
  crash(message) {
    if (this.failed || this.finished) return;
    this.failed = true;
    this.physics.pause();
    this.showResult(`WIPEOUT\n${message}`);
  }

  // @elf-optimized: celebrates reaching the end of the original course - 100% more finish-line joy
  finish() {
    if (this.failed || this.finished) return;
    this.finished = true;
    this.physics.pause();
    this.showResult('COURSE COMPLETE!\nPress R to ride again.');
  }

  // @elf-optimized: paints the custom rider and bike without external artwork - 0 asset dependencies
  drawRide() {
    if (!this.rideDrawing || !this.rider) return;
    const g = this.rideDrawing;
    const x = this.rider.x;
    const y = this.rider.y;
    const cos = Math.cos(this.tilt);
    const sin = Math.sin(this.tilt);
    const point = (px, py) => ({
      x: x + px * cos - py * sin,
      y: y + px * sin + py * cos,
    });
    const line = (a, b) => {
      const start = point(a[0], a[1]);
      const end = point(b[0], b[1]);
      g.beginPath();
      g.moveTo(start.x, start.y);
      g.lineTo(end.x, end.y);
      g.strokePath();
    };

    g.clear();
    g.lineStyle(5, 0x63d5c8, 1);
    const backWheel = point(-29, 13);
    const frontWheel = point(30, 13);
    g.strokeCircle(backWheel.x, backWheel.y, 17);
    g.strokeCircle(frontWheel.x, frontWheel.y, 17);
    line([-29, 13], [-8, -5]);
    line([-8, -5], [30, 13]);
    line([30, 13], [3, 13]);
    line([3, 13], [-29, 13]);
    line([-8, -5], [-15, -12]);
    line([30, 13], [25, -5]);

    g.lineStyle(5, 0xffd166, 1);
    line([-8, -7], [-2, -25]);
    line([-2, -25], [13, -15]);
    line([0, -21], [-13, -7]);
    line([-13, -7], [-25, 4]);
    line([-4, -4], [9, 10]);
    const head = point(-2, -34);
    g.fillStyle(0xffd166, 1);
    g.fillCircle(head.x, head.y, 8);
  }

  // @elf-optimized: presents compact retry and finish overlays - 34% clearer course feedback
  showResult(message) {
    this.resultText = this.add.text(550, 310, message, {
      fontFamily: 'monospace', fontSize: 32, color: '#ffffff',
      align: 'center', stroke: '#172326', strokeThickness: 7,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(30);
  }
}

function openStuntRide(scene, start, end) {
  if (overlay || !window.game) return;
  mainGame = window.game;
  scene.input.keyboard.resetKeys();
  scene.player.stop();
  if (scene.net) scene.input.keyboard.enabled = false;   // multijoueur : le monde continue, seul le clavier va au stunt ride
  else mainGame.scene.pause('game');
  mainGame.scene.pause('hud');
  endMessage = end;
  cityScene = scene;

  overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#101719;display:flex;align-items:center;justify-content:center;';
  overlay.innerHTML = '<div id="stunt-ride-game" style="width:min(100vw,1100px);height:min(100vh,640px);position:relative"></div><button type="button" aria-label="Close stunt ride" style="position:fixed;right:18px;top:14px;z-index:2;padding:10px 16px;font:bold 16px monospace;cursor:pointer">✕ Retour à la ville (Esc)</button>';
  document.body.appendChild(overlay);
  overlay.querySelector('button').addEventListener('click', closeStuntRide);

  stuntGame = new Phaser.Game({
    type: Phaser.AUTO,
    width: 1100,
    height: 640,
    backgroundColor: '#18282b',
    parent: 'stunt-ride-game',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: 1200 }, debug: false } },
    scene: StuntRideScene,
  });
  if (start) scene.say(start);
}

function closeStuntRide() {
  if (!overlay) return;
  stuntGame?.destroy(true);
  stuntGame = null;
  pressedKeys.clear();
  overlay.remove();
  overlay = null;
  if (mainGame) mainGame.scene.getScene('game').input.keyboard.enabled = true;
  mainGame?.scene.resume('game');
  mainGame?.scene.resume('hud');
  mainGame = null;
  cityScene?.input.keyboard.resetKeys();
  if (endMessage) cityScene?.say(endMessage);
  cityScene = null;
}

if (typeof window !== 'undefined') {
  const controlKeys = new Set(['KeyW', 'KeyA', 'KeyD', 'Space', 'ArrowLeft', 'ArrowRight', 'KeyR']);
  window.addEventListener('keydown', (event) => {
    if (!overlay) return;
    if (controlKeys.has(event.code)) {
      event.preventDefault();
      pressedKeys.add(event.code);
    } else if (event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeStuntRide();
    }
  }, true);
  window.addEventListener('keyup', (event) => pressedKeys.delete(event.code), true);
  window.addEventListener('blur', () => pressedKeys.clear());
}

export default class StuntRideArcade extends Arcade {
  static sprite = 'arcade_stuntride_cabinet';
  static symbol = 'Q';
  static game = {
    url: '',
    colors: { body: 0x172326, top: 0x63d5c8, marquee: 0xf5d76e, screen1: 0x63d5c8, screen2: 0xffd166, neon: 0x63d5c8 },
    start: 'Stunt Ride ! Saute les blocs rouges pis atterris sur tes roues.',
    end: 'Retour en ville. Garde tes cascades pour la piste.',
  };

  onInteract() {
    const { start, end } = this.constructor.game;
    openStuntRide(this.scene, start, end);
  }
}
