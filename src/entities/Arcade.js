import Entity from '../Entity.js';

// Borne d'arcade générique : E à côté = jouer à un jeu web (public/<dossier>/index.html) par-dessus la ville.
// Pour ajouter une borne : créer src/entities/MonJeuArcade.js qui étend Arcade, avec un symbole
// et un `static game` (voir DoomArcade.js), puis placer le symbole dans src/map.js.
// Cette classe n'a pas de symbole : elle n'apparaît pas toute seule sur la carte.

const OVERLAY_ID = 'arcade-overlay';

function makeTexture(scene, key, c) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(c.body).fillRect(4, 0, 48, 60);             // caisse
  g.fillStyle(c.top).fillRect(4, 0, 48, 12);              // fronton
  g.fillStyle(c.marquee).fillRect(10, 4, 36, 4);          // marquee
  g.fillStyle(0x000000).fillRect(10, 16, 36, 22);         // écran
  g.fillStyle(c.screen1).fillRect(14, 20, 28, 6);         // logo du jeu
  g.fillStyle(c.screen2).fillRect(18, 28, 20, 6);
  g.fillStyle(0x444444).fillRect(6, 42, 44, 10);          // panneau de contrôle
  g.fillStyle(0xff0000).fillCircle(18, 47, 3);            // joystick
  g.fillStyle(0x00c8ff).fillCircle(32, 47, 2.5).fillCircle(40, 47, 2.5);
  g.lineStyle(2, c.neon).strokeRect(4, 0, 48, 60);        // néon
  g.generateTexture(key, 56, 60);
  g.destroy();
}

export default class Arcade extends Entity {
  static sprite = 'arcade_cabinet';
  static symbol = null;   // classe de base : chaque borne choisit son symbole
  static solid = true;
  static mapMarker = { color: 0xff00ff, r: 6, label: 'Arcade' };

  // À redéfinir dans chaque borne.
  static game = {
    url: '',            // page du jeu, relative à la racine du site (ex. './doom/index.html')
    colors: { body: 0x2a1a3a, top: 0x7a1010, marquee: 0xffcc00, screen1: 0xcc2200, screen2: 0xff7700, neon: 0xff00ff },
    start: '',          // bulle quand on lance le jeu
    end: '',            // bulle quand on revient en ville
  };
  static net = 'local';   // multijoueur : chacun joue à DOOM sur son écran

  constructor(scene, x, y) {
    makeTexture(scene, new.target.sprite, new.target.game.colors);
    super(scene, x, y);
    // Fixe comme un mur : jamais poussée (joueur, voitures), jamais déplacée par la physique.
    this.body.setImmovable(true);
    this.body.pushable = false;
    this.body.moves = false;
  }

  onInteract(player) {
    if (document.getElementById(OVERLAY_ID)) return;
    const { url, start, end } = this.constructor.game;
    const scene = this.scene;
    scene.input.keyboard.resetKeys();
    scene.input.keyboard.enabled = false;   // le clavier va à DOOM
    player.stop();
    if (!scene.net) {                        // en multi, le monde des autres continue
      scene.physics.pause();
      scene.started = false;                 // GameScene.update ne fait plus avancer le monde
    }

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#000';
    const frame = document.createElement('iframe');
    frame.src = url;
    frame.allow = 'fullscreen';
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
    const close = document.createElement('button');
    close.textContent = '✕ Retour à la ville (F10)';
    close.style.cssText = 'position:absolute;top:10px;right:10px;padding:8px 14px;font:16px monospace;'
      + 'background:#b00020;color:#fff;border:2px solid #fff;cursor:pointer;z-index:1';
    overlay.append(frame, close);
    document.body.append(overlay);
    frame.addEventListener('load', () => frame.contentWindow?.focus());
    frame.focus();

    const quit = () => {
      removeEventListener('keydown', onKey, true);
      frame.contentWindow?.removeEventListener('keydown', onKey, true);
      if (document.pointerLockElement) document.exitPointerLock?.();
      overlay.remove();
      scene.input.keyboard.enabled = true;
      scene.input.keyboard.resetKeys();
      if (!scene.net) {
        scene.physics.resume();
        scene.started = true;
      }
      if (end) scene.say(end);
    };
    const onKey = (e) => { if (e.code === 'F10') { e.preventDefault(); quit(); } };
    close.addEventListener('click', quit);
    addEventListener('keydown', onKey, true);
    frame.addEventListener('load', () => frame.contentWindow?.addEventListener('keydown', onKey, true));

    if (start) scene.say(start);
  }
}
