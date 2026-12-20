# Décisions

## Temps réel : WebSocket et salons en mémoire (pas PocketBase)
Les jeux ont besoin de messages très fréquents (positions de 20 karts une dizaine de fois par seconde, traits de dessin en direct). Les écrire dans une base serait inutile et trop lourd pour le petit serveur. Un seul processus Node garde les salons en mémoire ; un salon dure une soirée, rien n'a besoin d'être gardé. Si le serveur redémarre, les salons en cours sont perdus : acceptable.

## Le serveur fait foi
Scores, minuteries, votes et tirages sont décidés par le serveur. Pour le kart, chaque téléphone simule son propre kart (réactivité), le serveur relaie les positions, gère les objets et vérifie un temps de tour minimal.

## Salons privés par code, sans compte
Code de 4 lettres (sans lettres ambiguës), QR code, jeton de reconnexion dans le téléphone. Limites anti-abus : 15 salons créés par adresse et par heure, 200 salons au total, débit de messages limité.

## Trois ambiances
Tout public par défaut. « Entre potes » et « Soirée 18+ » ajoutent environ moitié de contenus plus osés ; le 18+ demande une confirmation de l'hôte. Les contenus restent entre les joueurs du salon : aucun texte libre n'est publié ailleurs.

## Port et déploiement
Conteneur sur `127.0.0.1:3017` (le conteneur écoute sur 8080), servi sous `/la-tablee/` par le Caddy du socle. Toutes les adresses de l'application sont relatives pour fonctionner sous ce préfixe.

## Grand Prix en 3D (Three.js)
Demande du patron humain : une vraie course vue de derrière le kart (ou dans le kart), volant à gauche, pédales et objet à droite. La vue 3D utilise Three.js, réduit aux morceaux utiles par esbuild au moment de construire l'image (environ 140 Ko compressés), plutôt qu'un moteur maison. Le serveur compresse les fichiers (gzip). La physique et le réseau n'ont pas changé : la 3D ne fait que dessiner. Si le téléphone ne sait pas faire de 3D, on garde la vue du dessus. Le grand écran garde la vue du dessus (on y voit toute la course).

## Salle d'arcade : chacun sa partie, en même temps
Demande du patron humain : des jeux d'arcade classiques jouables de 1 à « autant qu'on est ». Plutôt que du tour par tour (à 12, on attendrait son tour 10 minutes), tout le monde joue sa propre partie en même temps et le classement s'affiche en direct. Le téléphone fait la physique (dessin 2D sur canevas, sans bibliothèque) et envoie son score ; le serveur garde le chrono, borne les scores à un maximum plausible et classe. Une « graine » commune donne à tous les mêmes parcours et les mêmes cibles (mélange de Fisher-Yates, identique sur tous les navigateurs). Terrain de taille fixe (1000 × 1800) pour que personne ne soit avantagé par un grand écran.

## Ce qui est reporté
Les Enchères, Le Duel, la Course d'obstacles (bille à incliner), les équipes pour d'autres jeux que le mime.
