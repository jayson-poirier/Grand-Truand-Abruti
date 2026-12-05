# Vue 3D (three.js)

Bouton en haut de l'écran ou touche **V** pour passer de la 2D à la 3D. Le choix est retenu par le navigateur.

## Contrôles en 3D (3e personne, par-dessus l'épaule)
- **Clic dans le jeu** : la souris est capturée et tourne la caméra. **Échap** la libère.
- **← →** tournent, **↑ ↓** regardent en haut et en bas (pour jouer sans souris).
- **WASD** bougent par rapport à la caméra : W avance devant. Le clic tire vers le viseur.
- **En voiture** : la caméra se replace derrière le char. La conduite ne change pas.
- La caméra s'approche quand un mur se trouve entre elle et le joueur.
Tout se règle dans `config.js`, section `camera`.

## Le principe
La 3D ne change **rien** au jeu. Phaser fait encore tout : la physique, les missions, la police, les collisions.
À chaque image, `World3D.js` lit l'état du jeu et le dessine en 3D :
- la **carte** (`map.js`) devient des blocs : les hauteurs sont dans `config.js` ;
- chaque **entité** de `scene.entities` reçoit un objet 3D à sa position `x/y`, avec sa `rotation`.

Une nouvelle entité apparaît donc en 3D **automatiquement**, avec le modèle par défaut (`defaultModel.js`) :
s'il est solide, le sprite est empilé en couches. S'il est dessiné sous les autres (depth < 0), il est posé à plat au sol. Sinon, il est debout et fait face à la caméra.

## Ajouter un modèle 3D
Crée un fichier dans `models/`. Il est chargé tout seul, il n'y a rien à enregistrer :

```js
import * as THREE from 'three';
import Pedestrian from '../../entities/Pedestrian.js';

export default {
  for: Pedestrian,                 // la classe visée (les sous-classes en héritent)
  create(ctx, entity) {            // une fois : renvoie un THREE.Object3D
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.CapsuleGeometry(10, 20), new THREE.MeshLambertMaterial({ color: 'tomato' })));
    group.children[0].position.y = 20;
    return group;
  },
  update(ctx, group, entity, dt) {}  // optionnel, à chaque image
};
```

- La position, la rotation et la visibilité sont déjà appliquées avant `update`.
- `ctx.texture('nom_image')` donne la texture three.js d'une image du jeu.
- `ctx.config` donne les réglages de `config.js`.

`for` accepte aussi un tableau de classes : `for: [Player, Cop]`.

Exemples : `models/Humanoid.js` (joueur, piétons, policiers, PNJ de mission), `models/Car.js`, `models/Checkpoint.js`, `models/Gift.js`, `models/Bullet.js`.

## Fichiers
| Fichier | Rôle |
|---|---|
| `View3D.js` | Scène Phaser : bouton, touche V, visée de la souris en 3D |
| `World3D.js` | Rendu three.js : terrain, entités, caméra |
| `config.js` | Caméra, hauteurs du terrain, lumière, brouillard |
| `defaultModel.js` | Modèle des entités sans fichier dans `models/` |
| `models/*.js` | Modèles dédiés |
