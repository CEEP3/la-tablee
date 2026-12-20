// Le catalogue des jeux, dans l'ordre où ils s'affichent dans le salon.
import * as kart from './kart.js';
import * as dessinVoyage from './dessin-voyage.js';
import * as quiz from './quiz.js';
import * as quiDeNous from './qui-de-nous.js';
import { fabriquer as fabriquerCourse } from './course.js';
import * as devineDessin from './devine-dessin.js';
import * as majorite from './majorite.js';
import * as phraseATrou from './phrase-a-trou.js';
import * as dessinExpress from './dessin-express.js';
import * as plusRapide from './plus-rapide.js';
import * as intrus from './intrus.js';
import * as bombe from './bombe.js';
import * as curseur from './curseur.js';
import * as chronoAveugle from './chrono-aveugle.js';
import * as tourInfernale from './tour-infernale.js';
import * as justeNombre from './juste-nombre.js';
import * as motMystere from './mot-mystere.js';
import * as mime from './mime.js';
import { JEUX_ARCADE } from './arcade-liste.js';

export const LISTE_JEUX = [
  kart,
  dessinVoyage,
  quiz,
  quiDeNous,
  fabriquerCourse('pouce'),
  devineDessin,
  majorite,
  phraseATrou,
  dessinExpress,
  plusRapide,
  fabriquerCourse('secoue'),
  intrus,
  bombe,
  curseur,
  chronoAveugle,
  tourInfernale,
  justeNombre,
  motMystere,
  mime,
  ...JEUX_ARCADE,
];

export const JEUX = Object.fromEntries(LISTE_JEUX.map((j) => [j.infos.id, j]));
