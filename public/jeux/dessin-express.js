import { el } from '../outils/ui.js';
import { fabriquer } from './ecrire-voter.js';
export const creer = fabriquer({
  titre: 'Dessin express',
  dessin: true,
  consigneVote: 'Vote pour le meilleur dessin (pas le tien !)',
  sujet: (v) => el('div', { class: 'question' }, '🖍️ Dessine : ', el('span', { style: { color: '#ffd23f' } }, v.sujet)),
});
