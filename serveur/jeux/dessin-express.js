// Dessin express : tout le monde dessine le même mot, puis vote pour le meilleur dessin.
import { creerEcrireVoter } from './ecrire-voter.js';

export const infos = {
  id: 'dessin-express',
  nom: 'Dessin express',
  emoji: '🖍️',
  categorie: 'Dessin',
  resume: 'Tout le monde dessine le même mot en 60 secondes, puis on vote pour le meilleur.',
  regle: 'Un mot, 60 secondes pour le dessiner. Ensuite, vote pour le plus beau (ou le plus drôle) dessin, pas le tien. Chaque vote reçu rapporte des points.',
  min: 3,
  duree: '5 min',
};

export function creer(ctx) {
  return creerEcrireVoter(ctx, { cle: 'dessin', manches: 3, dureeEcrire: 60000, dureeVote: 25000, dessin: true });
}
