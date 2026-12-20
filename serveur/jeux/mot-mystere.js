// Le Mot mystère : chacun invente une fausse définition d'un mot rare ; on vote pour la vraie.
import { creerEcrireVoter } from './ecrire-voter.js';

export const infos = {
  id: 'mot-mystere',
  nom: 'Le Mot mystère',
  emoji: '📖',
  categorie: 'Votes',
  resume: 'Invente une fausse définition crédible et trouve la vraie parmi celles des autres.',
  regle: 'Un vrai mot rare de la langue française. Invente-lui une définition qui a l’air vraie. Ensuite, trouve la vraie définition : +150 si tu la trouves, +100 par joueur piégé par la tienne.',
  min: 3,
  duree: '7 min',
};

export function creer(ctx) {
  return creerEcrireVoter(ctx, { cle: 'motMystere', manches: 4, dureeEcrire: 70000, dureeVote: 35000, verite: true, max: 110 });
}
