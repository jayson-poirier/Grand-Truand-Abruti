import Entity from '../Entity.js';

// Borne d'arcade : E à côté = jouer à DOOM (public/doom/, doom.wasm shareware) par-dessus le jeu.
// La texture est dessinée ici, pas besoin d'image dans bibliotheque/.
const TEXTURE = 'arcade_doom_cabinet';

function makeTexture(scene) {
  if (scene.textures.exists(TEXTURE)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x2a1a3a).fillRect(4, 0, 48, 60);           // caisse
  g.fillStyle(0x7a1010).fillRect(4, 0, 48, 12);           // fronton
  g.fillStyle(0xffcc00).fillRect(10, 4, 36, 4);           // marquee
  g.fillStyle(0x000000).fillRect(10, 16, 36, 22);         // écran
  g.fillStyle(0xcc2200).fillRect(14, 20, 28, 6);          // « DOOM » rouge
  g.fillStyle(0xff7700).fillRect(18, 28, 20, 6);
  g.fillStyle(0x444444).fillRect(6, 42, 44, 10);          // panneau de contrôle
  g.fillStyle(0xff0000).fillCircle(18, 47, 3);            // joystick
  g.fillStyle(0x00c8ff).fillCircle(32, 47, 2.5).fillCircle(40, 47, 2.5);
  g.lineStyle(2, 0xff00ff).strokeRect(4, 0, 48, 60);      // néon
  g.generateTexture(TEXTURE, 56, 60);
  g.destroy();
}

export default class Arcade extends Entity {
  static sprite = TEXTURE;
  static symbol = 'A';
  static solid = true;

  constructor(scene, x, y) {
    makeTexture(scene);
    super(scene, x, y);
    // Fixe comme un mur : jamais poussée (joueur, voitures), jamais déplacée par la physique.
    this.body.setImmovable(true);
    this.body.pushable = false;
    this.body.moves = false;
  }

  onInteract(player) {
    if (document.getElementById('doom-overlay')) return;
    const scene = this.scene;
    scene.input.keyboard.enabled = false;   // le clavier va à DOOM
    scene.physics.pause();
    scene.started = false;                   // GameScene.update ne fait plus avancer le monde

    const overlay = document.createElement('div');
    overlay.id = 'doom-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#000';
    const frame = document.createElement('iframe');
    frame.src = './doom/index.html';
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
      overlay.remove();
      scene.input.keyboard.enabled = true;
      scene.input.keyboard.resetKeys();
      scene.physics.resume();
      scene.started = true;
      scene.say('Retour à la réalité. Les démons de Mars peuvent attendre.');
    };
    const onKey = (e) => { if (e.code === 'F10') { e.preventDefault(); quit(); } };
    close.addEventListener('click', quit);
    addEventListener('keydown', onKey, true);
    frame.addEventListener('load', () => frame.contentWindow?.addEventListener('keydown', onKey, true));

    scene.say('Rip and tear !');
  }
}
