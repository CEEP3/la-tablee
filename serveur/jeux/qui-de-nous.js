// Qui de nous ? : chacun vote pour un joueur ; on marque en votant comme la majorité.
import { ajouter, minuteur } from './outils.js';

export const infos = {
  id: 'qui-de-nous',
  nom: 'Qui de nous ?',
  emoji: '👉',
  categorie: 'Votes',
  resume: 'Vote pour le joueur qui correspond le mieux. Pense comme la majorité !',
  regle: '« Qui de nous est le plus susceptible de… ? » Vote pour un joueur (toi compris). Tu marques si tu votes comme la majorité.',
  min: 3,
  duree: '4 min',
};

export function creer(ctx) {
  const questions = ctx.tirer('quiDeNous', Number(ctx.options.questions) || 8);
  const e = { i: -1, phase: 'vote', fin: null, votes: new Map(), resultat: null, scores: new Map(), titres: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= questions.length) {
      const titres = [...e.titres].map(([id, liste]) => ({ id, liste }));
      return ctx.fin(e.scores, { titres });
    }
    e.votes = new Map();
    e.resultat = null;
    phase('vote', 20000, revele);
  }

  function revele() {
    const compte = new Map();
    for (const cible of e.votes.values()) compte.set(cible, (compte.get(cible) || 0) + 1);
    const tries = [...compte].sort((a, b) => b[1] - a[1]);
    const max = tries[0]?.[1] || 0;
    const elus = tries.filter(([, n]) => n === max && max > 0).map(([id]) => id);
    for (const [votant, cible] of e.votes) if (elus.includes(cible)) ajouter(e.scores, votant, 100);
    for (const id of elus) {
      const l = e.titres.get(id) || [];
      l.push(questions[e.i]);
      e.titres.set(id, l);
    }
    e.resultat = { compte: tries.map(([id, n]) => ({ id, n })), elus };
    phase('resultat', 8000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'vote' && ctx.actifs().every((id) => e.votes.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'vote' && e.phase === 'vote' && ctx.participants.includes(m.cible)) {
        e.votes.set(id, m.cible);
        if (ctx.actifs().every((j) => e.votes.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: questions.length, q: questions[e.i], candidats: ctx.participants, nbVotes: e.votes.size, nbJoueurs: ctx.participants.length };
      if (id) v.monVote = e.votes.get(id) ?? null;
      if (e.resultat) {
        v.resultat = e.resultat;
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
