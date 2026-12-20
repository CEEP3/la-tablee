// La Phrase à trou : chacun complète la phrase, on vote pour la réponse la plus drôle.
import { creerEcrireVoter } from './ecrire-voter.js';

export const infos = {
  id: 'phrase-a-trou',
  nom: 'La Phrase à trou',
  emoji: '✍️',
  categorie: 'Votes',
  resume: 'Complète la phrase de la façon la plus drôle, puis vote pour la meilleure.',
  regle: 'Une phrase avec un trou. Écris la fin la plus drôle, puis vote pour ta préférée (pas la tienne !). Chaque vote reçu rapporte des points.',
  min: 3,
  duree: '6 min',
};

export function creer(ctx) {
  return creerEcrireVoter(ctx, { cle: 'phraseATrou', manches: 5, dureeEcrire: 60000, dureeVote: 30000, max: 90 });
}
