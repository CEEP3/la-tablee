import { el } from '../outils/ui.js';
import { fabriquer } from './ecrire-voter.js';
export const creer = fabriquer({
  titre: 'Le Mot mystère',
  max: 110,
  indice: 'Invente une définition qui a l’air vraie…',
  consigneVote: 'Laquelle est la VRAIE définition ?',
  sujet: (v) => el('div', {}, el('div', { class: 'grande-reponse' }, v.sujet), el('p', { class: 'centre petit' }, v.phase === 'ecrire' ? 'Invente une fausse définition crédible.' : '')),
});
