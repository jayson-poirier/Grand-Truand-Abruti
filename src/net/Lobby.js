import Net from './Net.js';

// Menu de départ (HTML par-dessus le jeu) : Solo, Créer une partie, ou Rejoindre avec un code.
// onStart(online) est appelé au lancement : online = null en solo, sinon { net, name, peers }.
const STYLE = `
  .lobby { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; font: 18px monospace; color: #fff; }
  .lobby .box { background: rgba(0,0,0,.75); border: 3px solid #fff; padding: 24px 28px; display: grid; gap: 12px; width: min(360px, 90vw); }
  .lobby h1 { margin: 0 0 8px; font-size: 28px; text-align: center; color: #ffd23f; }
  .lobby input, .lobby button { font: inherit; padding: 8px 10px; border: 2px solid #fff; background: #222; color: #fff; }
  .lobby button { cursor: pointer; }
  .lobby button:hover { background: #ffd23f; color: #000; }
  .lobby .row { display: flex; gap: 8px; }
  .lobby .row input { width: 6em; text-transform: uppercase; letter-spacing: 4px; text-align: center; }
  .lobby .row button { flex: 1; }
  .lobby .status { min-height: 1.4em; color: #ffd23f; text-align: center; }
`;

const HTML = `
  <style>${STYLE}</style>
  <div class="box">
    <h1>GRAND TRUAND ABRUTI</h1>
    <input class="name" maxlength="16" placeholder="Ton nom de douchebag">
    <button class="solo">Jouer en solo</button>
    <button class="create">Créer une partie</button>
    <div class="row"><input class="code" maxlength="4" placeholder="CODE"><button class="join">Rejoindre</button></div>
    <div class="status"></div>
  </div>
`;

export default class Lobby {
  constructor(onStart) {
    this.onStart = onStart;
    this.el = document.createElement('div');
    this.el.className = 'lobby';
    this.el.innerHTML = HTML;
    document.body.append(this.el);

    const $ = (selector) => this.el.querySelector(selector);
    this.status = $('.status');
    this.nameInput = $('.name');
    this.codeInput = $('.code');
    try { this.nameInput.value = localStorage.getItem('gta-name') ?? ''; } catch {}

    $('.solo').onclick = () => this.launch(null);
    $('.create').onclick = () => this.connect();
    $('.join').onclick = () => this.connect(this.codeInput.value.trim().toUpperCase());
    this.codeInput.onkeydown = (event) => {
      if (event.key === 'Enter') $('.join').click();
    };
  }

  async connect(code) {
    if (this.busy) return;
    if (code === '') return this.show('Entre le code de 4 lettres');
    this.busy = true;
    for (const button of this.el.querySelectorAll('button')) button.disabled = true;
    const name = this.nameInput.value.trim() || 'Truand';
    try { localStorage.setItem('gta-name', name); } catch {}
    this.show('Connexion…');
    const net = new Net();
    try {
      const welcome = await net.start(name, code);
      this.show(code ? 'Chargement du monde…' : 'Partie ' + welcome.code + ' créée !');
      await this.launch({ net, name, peers: welcome.peers });
    } catch (err) {
      this.show(err.message);
      net.leave();
      this.busy = false;
      for (const button of this.el.querySelectorAll('button')) button.disabled = false;
    }
  }

  async launch(online) {
    for (const button of this.el.querySelectorAll('button')) button.disabled = true;
    await this.onStart(online);
    this.el.remove();
  }

  show(text) { this.status.textContent = text; }
}
