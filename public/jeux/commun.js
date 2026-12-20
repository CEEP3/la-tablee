// Morceaux d'écran partagés par plusieurs jeux.
import { el, chrono, titreManche, tableauScores, joueurBadge } from '../outils/ui.js';

export function haut(v, texte) {
  return el('div', {}, titreManche(texte, v.num, v.total), el('div', { class: 'centre' }, chrono(v.fin)));
}

export function scoresManche(v, api, max = 5) {
  if (!v.scores) return null;
  return el('section', { class: 'carte' }, el('h2', {}, 'Scores'), tableauScores(v.scores, api.joueur, { max }));
}

export function monGain(gains, api) {
  if (!api.moi || !gains) return null;
  const g = gains[api.moi];
  return el('p', { class: 'centre gains gros' }, g ? `+${g} points` : '');
}

export function nomDe(api, id) {
  return api.joueur(id)?.pseudo || '?';
}

export function badge(api, id) {
  return joueurBadge(api.joueur(id), { petit: true });
}

// Lancer le son une seule fois par « clé ».
export function uneFois(memoire, cle, f) {
  if (memoire.has(cle)) return;
  memoire.add(cle);
  f();
}
