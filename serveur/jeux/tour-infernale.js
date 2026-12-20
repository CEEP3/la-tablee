// La Tour infernale : empiler des blocs au bon moment, la tour la plus haute gagne.
import { creerEpreuves } from './epreuves.js';

export const infos = {
  id: 'tour-infernale',
  nom: 'La Tour infernale',
  emoji: '🏗️',
  categorie: 'Réflexes',
  resume: 'Touche au bon moment pour empiler les blocs : la tour la plus haute gagne.',
  regle: 'Un bloc glisse de gauche à droite : touche l’écran pour le lâcher. Ce qui dépasse tombe, et le bloc suivant est plus petit. Deux manches, la plus haute tour gagne.',
  min: 1,
  duree: '2 min',
};

export function creer(ctx) {
  return creerEpreuves(ctx, ['tour', 'tour']);
}
