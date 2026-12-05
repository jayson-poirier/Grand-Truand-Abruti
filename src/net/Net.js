// Connexion au relais multijoueur (server/index.js).
// Adresse : VITE_SERVER_URL dans un fichier .env (ex. ws://localhost:8080), sinon le serveur de la VM.
const URL = import.meta.env.VITE_SERVER_URL || 'wss://watchhub-server.duckdns.org/gta/';
const VERSION = 2;   // à augmenter quand le format des messages change : les vieux onglets seront refusés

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
      const ws = this.ws = new WebSocket(URL);
      let connected = false;
      const fail = (message) => {
        clearTimeout(timeout);
        reject(new Error(message));
        ws.close();
      };
      const timeout = setTimeout(() => fail('Le serveur ne répond pas. Réessaie.'), 10000);
      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.send(code ? { t: 'join', code, name, v: VERSION, rejoin } : { t: 'create', name, v: VERSION });
      };
      ws.onerror = () => fail('Serveur injoignable');
      ws.onclose = () => {
        clearTimeout(timeout);
        reject(new Error('Serveur injoignable'));
        if (connected && this.ws === ws && !this.leaving) this.emit({ t: 'closed' });
      };
      ws.onmessage = (event) => {
        if (this.ws !== ws) return;
        let msg;
        try { msg = JSON.parse(event.data); } catch { return; }
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'welcome') {
          connected = true;
          clearTimeout(timeout);
          Object.assign(this, { id: msg.id, code: msg.code, hostId: msg.hostId });
          resolve(msg);
        }
        if (msg.t === 'error') return fail(msg.msg);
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
