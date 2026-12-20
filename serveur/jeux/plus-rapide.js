// Le Plus Rapide : une suite d'épreuves de réflexe, de coup d'œil et de mémoire.
import { creerEpreuves } from './epreuves.js';
import { melanger } from './outils.js';

export const infos = {
  id: 'plus-rapide',
  nom: 'Le Plus Rapide',
  emoji: '🏁',
  categorie: 'Réflexes',
  resume: 'Six épreuves éclair : réflexe, coup d’œil, mémoire, calcul, mitraillette.',
  regle: 'Six épreuves très courtes, tout le monde en même temps. Lis la consigne, puis sois le plus rapide. Attention aux faux départs !',
  min: 1,
  duree: '3 min',
};

export function creer(ctx) {
  const types = ['vert', ...melanger(['compte', 'cibles', 'memoire', 'calcul', 'clic']), 'vert'];
  return creerEpreuves(ctx, types);
}
