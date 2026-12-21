// Tirage des contenus selon l'ambiance choisie par l'hôte.
//   Tout public : seulement les contenus « tp ».
//   Entre potes : « tp » + « potes » (les seconds sortent plus souvent).
//   Soirée (18+) : « potes » + « soirée » (les seconds sortent plus souvent), plus « tp » pour les jeux neutres.
import * as quiz from './quiz.js';
import { justeNombre, quiDeNous, majorite, phraseATrou, motMystere, intrus } from './questions.js';
import { dessin, mime, phrasesDepart, curseur, bombe } from './ambiance.js';
import { melanger } from '../jeux/outils.js';

const CONTENUS = {
  quiz: { tp: quiz.tp, potes: quiz.potes, soiree: quiz.soiree, neutre: true },
  justeNombre: { ...justeNombre, neutre: true },
  motMystere: { ...motMystere, neutre: true },
  quiDeNous,
  majorite,
  phraseATrou,
  intrus,
  dessin: { ...dessin, neutre: true },
  mime: { ...mime, neutre: true },
  phrasesDepart,
  curseur: { ...curseur, neutre: true },
  bombe: { ...bombe, neutre: true },
};

export function reserve(cle, ambiance) {
  const c = CONTENUS[cle];
  if (!c) throw new Error(`contenu inconnu : ${cle}`);
  const tp = c.tp || [];
  const potes = c.potes || [];
  const soiree = c.soiree || [];
  if (ambiance === 'potes') return { forts: potes, autres: tp };
  if (ambiance === 'soiree') return { forts: soiree, autres: c.neutre ? [...potes, ...tp] : potes.length ? potes : tp };
  return { forts: [], autres: tp };
}

// n éléments sans doublon tant que possible ; environ la moitié vient des contenus « forts » de l'ambiance.
// `vus` (la mémoire du salon) fait passer d'abord ce qui n'est pas encore sorti dans la soirée, puis le plus ancien.
export function tirer(cle, ambiance, n, vus = new Map()) {
  const { forts, autres } = reserve(cle, ambiance);
  if (!vus.has(cle)) vus.set(cle, new Map());
  const sortis = vus.get(cle);
  const ordre = (liste) => melanger(liste).sort((x, y) => (sortis.get(x) || 0) - (sortis.get(y) || 0));
  const f = ordre(forts);
  const a = ordre(autres);
  const sortie = [];
  const partForts = forts.length ? Math.max(Math.ceil(n * 0.5), n - a.length) : 0;
  sortie.push(...f.slice(0, partForts));
  sortie.push(...a.slice(0, n - sortie.length));
  if (sortie.length < n) sortie.push(...f.slice(partForts, partForts + n - sortie.length));
  const tirage = (sortis.tirage = (sortis.tirage || 0) + 1);
  for (const x of sortie) sortis.set(x, tirage);
  const tout = [...f, ...a];
  while (sortie.length < n && tout.length) sortie.push(tout[sortie.length % tout.length]);
  return melanger(sortie);
}
