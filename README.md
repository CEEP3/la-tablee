# 🍽️ La Tablée

Des mini-jeux à jouer **ensemble sur téléphone** pendant les repas de famille et les soirées entre amis.
Un joueur crée un salon, les autres rejoignent avec un **code de 4 lettres** (ou un QR code). Jusqu'à **20 joueurs** par salon. Pas de compte, pas d'installation.

Un **grand écran** facultatif (télé, ordinateur) peut afficher le salon : ouvrir le site, puis « Écran commun ».

## Les jeux

| Jeu | En bref |
|---|---|
| 🏎️ Le Grand Prix | Course de karts en 3D, en vertical : volant à gauche, gaz, frein/marche arrière et objet à droite ; caméra derrière le kart ou dans le kart ; objets à lancer (huile, fusée, guêpe, turbo, bouclier) ; 3 circuits ; le grand écran montre tout le circuit vu du dessus |
| 🖼️ Le Dessin qui voyage | Une phrase devient un dessin, qui devient une phrase… |
| ⚡ Le Quiz éclair | Questions à choix, juste et vite |
| 👉 Qui de nous ? | Vote pour le joueur qui correspond le mieux |
| 👍 La Course du pouce | Tapoter le plus vite possible |
| ✏️ Devine mon dessin | Un joueur dessine en direct, les autres devinent |
| 🐑 La Majorité | Répondre comme tout le monde |
| 🕳️ La Phrase à trou | Compléter de la façon la plus drôle, puis voter |
| 🎨 Dessin express | Tout le monde dessine le même mot, puis on vote |
| ⏱️ Le Plus Rapide | Six épreuves éclair |
| 📳 La Course secouée | Secouer le téléphone pour avancer |
| 🕵️ L'Intrus | Un joueur a un mot différent : le démasquer |
| 💣 La Bombe | Dire un mot de la catégorie et passer la bombe |
| 🎚️ Le Curseur | Placer le curseur au plus près de la cible secrète |
| 🙈 Le Chrono aveugle | Arrêter le chrono pile, à l'aveugle |
| 🏗️ La Tour infernale | Empiler les blocs au bon moment |
| 🔢 Le Juste Nombre | Estimer un nombre |
| 📖 Le Mot mystère | Inventer une fausse définition, trouver la vraie |
| 🎭 Mime en équipes | Deux équipes, 60 secondes |

### La salle d'arcade (de 1 à 20 joueurs)

Tout le monde joue **en même temps, chacun sur son téléphone**, avec le classement en direct (et sur le grand écran). Ça marche aussi tout seul. L'hôte choisit une partie courte, normale ou longue. Tout le monde a les mêmes parcours et les mêmes cibles.

| Jeu | En bref |
|---|---|
| 🎳 Le Bowling | En 3D derrière la boule ; effet en fin de geste ; strikes et spares comptés comme au vrai bowling |
| 🎯 Les Fléchettes | Viser avec une main qui tremble ; doubles, triples, mille |
| 🏀 Le Panier | Tir en 3D, panier qui bouge, série « en feu » |
| 🕹️ Le Flipper | Plateau illustré « Cosmo », jeux de lumière, champignons, cibles, couloirs T-A-B et multiplicateur |
| 🎱 Le Billard | Lance-pierre, bille fantôme ; empocher un maximum en peu de coups |
| ⛳ Le Mini-golf | Six parcours (sable, eau, barrière mobile…) |
| 🥫 Le Chamboule-tout | Faire tomber la pyramide de boîtes |
| 🦆 Le Stand de tir | Canards, cibles, étoiles… et bombes à éviter ; recharger le pistolet |
| 🧱 Le Casse-briques | Niveaux, bonus, multi-balles |
| 🏒 L'Air hockey | Match contre un robot qui progresse |
| ⚽ Les Tirs au but | Gardien qui apprend tes habitudes, lucarnes |
| 🥌 Le Curling | Lancer, puis balayer en frottant l'écran |
| 🐹 La Tape-taupe | Taper les taupes, pas le lapin |
| 🤹 Le Jongleur | Garder le ballon en l'air |
| 🎳 Le Roule-boule | Faire sauter la boule dans les anneaux (100 dans les coins) |
| 🦆 La Pêche aux canards | Plonger l'hameçon sur l'anneau des canards ; nombres cachés, canard d'or, chaussure |
| ⭕ Le Lancer d'anneaux | Encercler les bouteilles malgré le vent ; doublés |
| 🏇 La Course de chevaux | Rouler la bille dans les trous 1-2-3 ; tous les chevaux sur la même piste, en grand sur le grand écran |

Et pour jouer **ensemble** plutôt que chacun de son côté :

| Jeu | En bref |
|---|---|
| 🎳 Bowling chacun son tour | Pistes de 2 à 4 joueurs ; les autres regardent la boule de celui qui lance, en direct et en 3D |
| 🏒 Air hockey en duel | Un contre un, téléphone contre téléphone, premier à 7 (joueur en trop = robot) |
| 🏓 Le Ping-pong | Duel en direct, angles et smashs, premier à 11 |

Effets partout : confettis, étincelles, feux d'artifice (strike, triple, trou en un…), secousses ; pluie de confettis sur les résultats.

Chaque jeu rapporte des points au **tournoi de la soirée** (10, 8, 6, 5, 4, 3, 2 puis 1 point selon le rang).

**Ambiances** choisies par l'hôte : *Tout public* (par défaut), *Entre potes*, *Soirée 18+* (confirmation demandée).

## Lancer en local

```sh
npm install
npm start            # http://localhost:8080 (construit d'abord vendor/trois.js, le moteur 3D)
```

Avec Docker : `docker compose up -d --build` → http://127.0.0.1:3017

## Tests

- `npm test` : 20 joueurs robots jouent aux 40 jeux de bout en bout contre le vrai serveur (mettre `TABLEE_ECHELLE=0.2` pour accélérer les minuteries).
- `tests/ui/arcade.mjs` : essai des jeux d'arcade (gestes simulés, captures ; `JEU=bowling` pour un seul).
- `tests/ui/duel.mjs` : deux téléphones face à face (air hockey, ping-pong) ; `tests/ui/bowling-tour.mjs` : une partie de bowling chacun son tour à deux, jusqu'aux résultats.
- `tests/ui/kart.mjs` : essai du Grand Prix en 3D (gaz, volant, changement de caméra), avec captures.
- `tests/ui/parcours.mjs` : parcours navigateur (Playwright) avec 4 téléphones et un grand écran ; viser un serveur déjà lancé (variable `BASE`, par défaut http://127.0.0.1:18100/).

## Organisation du code

- `serveur/index.js` : serveur HTTP (fichiers de `public/`) + WebSocket sur `/ws`.
- `serveur/salons.js` : salons, joueurs, hôte, reconnexion, tournoi.
- `serveur/jeux/` : la logique de chaque jeu (le serveur fait foi).
- `serveur/contenus/` : questions, mots, phrases, par ambiance.
- `public/` : l'application (sans outil de construction), `public/jeux/` un module par jeu.
- `public/outils/circuits.js` : les circuits du Grand Prix, partagés par le serveur et le client.
- `public/jeux/arcade.js` : moteur commun de la salle d'arcade (écran, toucher, score en direct, petite physique) ; `serveur/jeux/arcade.js` et `arcade-liste.js` côté serveur.
- `public/jeux/bowling-scene.js` : la piste de bowling en 3D ; `bowling-physique.js` la physique et le score, partagés par les deux bowlings ; `perspective.js` la petite perspective des jeux de foire.
- Duels : `serveur/jeux/duel.js` (tables de deux, relais) et `public/jeux/duel-reseau.js` (arbitre, envoi, vue retournée). Bowling chacun son tour : `serveur/jeux/bowling-tour.js`.
- `public/jeux/kart3d.js` : la vue 3D du pilote (Three.js, réduit par `npm run construire` dans `vendor/trois.js`, non versionné).

Voir aussi `DECISIONS.md` et `CHANGELOG.md`.
