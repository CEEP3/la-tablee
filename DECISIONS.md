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

## Arcade 2 : jouer ensemble sans tout faire passer par le serveur
Demande du patron humain : des duels en direct (air hockey, ping-pong), du bowling chacun son tour, plus de jeux de foire et de plus beaux graphismes. Pour les duels, le serveur forme des tables de deux (le joueur en trop affronte un robot) ; à chaque table, un des deux téléphones (« l'arbitre ») fait la physique et envoie l'état à l'autre une vingtaine de fois par seconde, l'autre envoie sa raquette. Le serveur ne fait que relayer (nombres seulement), garder le chrono et les scores : il n'a pas à simuler 10 tables à 60 images par seconde. Chacun se voit en bas de l'écran (la table est retournée pour l'autre). Si l'arbitre part, l'autre reprend la partie. Pour le bowling chacun son tour, celui qui lance fait la physique et la diffuse ; le serveur tient les feuilles de score, vérifie le nombre de quilles et passe la main (45 secondes au plus par tour). Pistes de 4 au plus, jouées en même temps, pour ne pas attendre 10 minutes à 12. Le bowling en 3D réutilise Three.js (déjà là pour le kart) ; les jeux de foire restent en 2D avec une petite perspective maison.

## Ce qui est reporté
Les Enchères, la Course d'obstacles (bille à incliner), les équipes pour d'autres jeux que le mime.
