import Arcade from './Arcade.js';

// Borne DOOM : public/doom/ (doom.wasm shareware).
export default class DoomArcade extends Arcade {
  static sprite = 'arcade_doom_cabinet';
  static symbol = 'Z';
  static game = {
    url: './doom/index.html',
    colors: { body: 0x2a1a3a, top: 0x7a1010, marquee: 0xffcc00, screen1: 0xcc2200, screen2: 0xff7700, neon: 0xff00ff },
    start: 'Rip and tear !',
    end: 'Retour à la réalité. Les démons de Mars peuvent attendre.',
  };
}
