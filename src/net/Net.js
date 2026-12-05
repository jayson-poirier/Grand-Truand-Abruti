// Connexion au relais multijoueur (server/index.js).
// Adresse : VITE_SERVER_URL dans un fichier .env (ex. ws://localhost:8080), sinon le serveur de la VM.
const URL = import.meta.env.VITE_SERVER_URL || 'wss://watchhub-server.duckdns.org/gta/';
const VERSION = 3;   // la carte et les entités doivent correspondre entre tous les joueurs

export default class Net {
  id = null;          // mon id de client
  code = null;        // code de la partie
  hostId = null;      // id du client qui simule le monde
  handlers = {};

  get isHost() { return this.id === this.hostId; }

  // Ouvre la connexion puis crée (sans code) ou rejoint une partie. Résout avec le message « welcome ».
  // rejoin = reconnexion : si la salle a disparu, le serveur la recrée avec le même code.
  start(name, code, rejoin = false) {
    return new Promise((resolve, reject) => {
      this.leaving = false;
      this.ws = new WebSocket(URL);
      this.ws.onopen = () => this.send(code ? { t: 'join', code, name, v: VERSION, rejoin } : { t: 'create', name, v: VERSION });
      this.ws.onerror = () => reject(new Error('Serveur injoignable'));
      this.ws.onclose = () => {
        reject(new Error('Serveur injoignable'));
        if (!this.leaving) this.emit({ t: 'closed' });
      };
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.t === 'welcome') {
          Object.assign(this, { id: msg.id, code: msg.code, hostId: msg.hostId });
          resolve(msg);
        }
        if (msg.t === 'error') reject(new Error(msg.msg));
        if (msg.t === 'host') this.hostId = msg.id;
        this.emit(msg);
      };
    });
  }

  // Quitter volontairement (pas de reconnexion)
  leave() {
    this.leaving = true;
    this.ws?.close();
  }

  send(msg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  on(type, fn) { this.handlers[type] = fn; }
  emit(msg) { this.handlers[msg.t]?.(msg); }
}
