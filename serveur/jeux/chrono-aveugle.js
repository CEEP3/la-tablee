// Le Chrono aveugle : arrêter un chrono pile au bon moment… sans le voir.
import { creerEpreuves } from './epreuves.js';

export const infos = {
  id: 'chrono-aveugle',
  nom: 'Le Chrono aveugle',
  emoji: '⏱️',
  categorie: 'Réflexes',
  resume: 'Arrête le chrono pile sur la cible… alors qu’il disparaît au bout de 3 secondes.',
  regle: 'Touche « Go », puis « Stop » quand tu penses que le temps demandé est écoulé. Le chrono s’efface après 3 secondes : compte dans ta tête ! Le plus proche gagne.',
  min: 1,
  duree: '2 min',
};

export function creer(ctx) {
  return creerEpreuves(ctx, ['chrono', 'chrono', 'chrono']);
}
