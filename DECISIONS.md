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

## Ce qui est reporté
Les Enchères, Le Duel, la Course d'obstacles (bille à incliner), les équipes pour d'autres jeux que le mime.
