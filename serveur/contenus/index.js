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
export function tirer(cle, ambiance, n) {
  const { forts, autres } = reserve(cle, ambiance);
  const f = melanger(forts);
  const a = melanger(autres);
  const sortie = [];
  const partForts = forts.length ? Math.max(Math.ceil(n * 0.5), n - a.length) : 0;
  sortie.push(...f.slice(0, partForts));
  sortie.push(...a.slice(0, n - sortie.length));
  if (sortie.length < n) sortie.push(...f.slice(partForts, partForts + n - sortie.length));
  const tout = [...f, ...a];
  while (sortie.length < n && tout.length) sortie.push(tout[sortie.length % tout.length]);
  return melanger(sortie);
}
