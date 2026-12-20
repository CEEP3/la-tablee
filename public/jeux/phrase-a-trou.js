import { el } from '../outils/ui.js';
import { fabriquer } from './ecrire-voter.js';
export const creer = fabriquer({
  titre: 'La Phrase à trou',
  max: 90,
  indice: 'Ta réponse la plus drôle…',
  consigneVote: 'Vote pour ta réponse préférée (pas la tienne !)',
  sujet: (v) => el('div', { class: 'question' }, v.sujet.replace('___', '……')),
});
