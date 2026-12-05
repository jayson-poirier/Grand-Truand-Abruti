# Multijoueur

Au menu : **Créer une partie** donne un code de 4 lettres, les autres le tapent dans **Rejoindre**. Jusqu'à 8 joueurs.

## Comment ça marche (version courte)

- Le navigateur de **l'hôte** (celui qui a créé la partie) fait tourner le monde : piétons, policiers, voitures garées, argent au sol…
  Il l'envoie aux autres 10 fois par seconde. Chez les invités, ces entités sont des **marionnettes** : elles suivent l'hôte sans réfléchir (`onUpdate`, `onTouch`, `onHit` désactivés).
- Chaque joueur fait tourner **son** `Player` et **la voiture qu'il conduit**, et les envoie 20 fois par seconde.
- Les tirs sont annoncés : chaque balle existe chez tout le monde. **Le dégât est appliqué par celui qui possède la cible** (moi pour mon joueur, l'hôte pour les piétons et les policiers).
- Chaque joueur a ses propres étoiles. Les policiers poursuivent le joueur recherché le plus proche.
- **L'hôte doit garder l'onglet du jeu visible** (le navigateur met en pause un onglet caché). S'il quitte, le joueur le plus ancien devient l'hôte et le monde continue chez lui (les minuteries internes des PNJ repartent de zéro).

Le code est dans `src/net/` (`Net.js` la connexion, `Sync.js` la synchronisation, `Lobby.js` le menu) et `src/entities/RemotePlayer.js` (les autres joueurs). Le serveur est dans `server/` : il ne fait que relayer les messages.

## Pour vos nouvelles entités

**Rien à faire dans la plupart des cas** : toute nouvelle entité placée dans `LANDMARKS` de `proceduralCity.js` ou créée par l'hôte est synchronisée automatiquement (position, rotation, image, teinte, visibilité, vie).

À savoir :

1. **Ne visez pas `this.scene.player`** pour une IA : c'est seulement le joueur local. Utilisez `this.scene.players` (tous les joueurs vivants).
2. **Étoiles** : `this.scene.addWanted(1, from)` donne l'étoile au joueur responsable (sans 2e argument : le joueur local).
3. **Toucher un joueur** : `other.isPlayer` est vrai aussi pour les autres joueurs. `other.money += 50`, `other.ammo += 30`, `other.hp = …` ou `other.wanted = …` sont envoyés automatiquement au bon joueur.
4. **`static net`** dans votre classe change le comportement :
   - rien (par défaut) : l'hôte la simule, les autres voient une marionnette ;
   - `static net = 'local'` : chacun la simule chez lui, jamais synchronisée (ex. `MissionGiver`, `PaintShop`). Pour ne réagir qu'au joueur local : `if (other !== this.scene.player) return;` ;
   - `static net = 'event'` : objet de courte durée créé par un tireur, comme `Bullet` (constructeur `(scene, x, y, angle, owner)`).
5. **Seul l'hôte crée des entités du monde.** Ce qu'un invité crée de son côté reste chez lui.
6. Un état que l'on veut voir chez les autres doit être visible (position, `setTexture`, `setTint`, `setVisible`). Un champ interne (`this.step`…) n'est pas envoyé.
7. Si vous changez le format des messages dans `src/net/`, augmentez `VERSION` dans `Net.js`.

## Tester en local

```sh
cd server && npm install && node index.js          # relais sur le port 8080
# dans un autre terminal, à la racine :
echo VITE_SERVER_URL=ws://localhost:8080 > .env.local
npm run dev
```

Ouvrez deux **fenêtres** (pas deux onglets : l'onglet caché de l'hôte serait en pause). Effacez `.env.local` pour revenir au serveur en ligne.

## Serveur en ligne

- Adresse : `wss://watchhub-server.duckdns.org/gta/` (la barre finale est obligatoire). Santé : `https://watchhub-server.duckdns.org/gta/health`.
- Déploiement automatique : tout push sur `main` qui touche `server/` relance le relais (`.github/workflows/deploy-server.yml`, secret `GTA_DEPLOY_KEY`).
