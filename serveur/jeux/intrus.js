// L'Intrus : tout le monde a le même mot secret, sauf un (ou deux) ; on donne des indices à voix haute, puis on vote.
import { ajouter, melanger, minuteur } from './outils.js';

export const infos = {
  id: 'intrus',
  nom: 'L’Intrus',
  emoji: '🕵️',
  categorie: 'Bluff',
  resume: 'Un joueur a un mot différent sans le savoir. Démasquez-le !',
  regle: 'Tout le monde reçoit le même mot secret… sauf l’intrus, qui en a un proche (et ne sait pas qu’il est l’intrus). Chacun dit un indice à voix haute, puis tout le monde vote.',
  min: 4,
  duree: '6 min',
};

export function creer(ctx) {
  const paires = ctx.tirer('intrus', Number(ctx.options.manches) || 3);
  const e = { i: -1, phase: 'mot', fin: null, mots: new Map(), intrus: [], ordre: [], vus: new Set(), votes: new Map(), resultat: null, scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= paires.length) return ctx.fin(e.scores);
    const [civil, autre] = melanger(paires[e.i]);
    const joueurs = ctx.actifs().length >= 4 ? ctx.actifs() : ctx.participants;
    const nb = joueurs.length >= 9 ? 2 : 1;
    e.intrus = melanger(joueurs).slice(0, nb);
    e.mots = new Map(ctx.participants.map((id) => [id, e.intrus.includes(id) ? autre : civil]));
    e.civil = civil;
    e.autre = autre;
    e.ordre = melanger(joueurs);
    e.vus = new Set();
    e.votes = new Map();
    e.resultat = null;
    phase('mot', 15000, indices);
  }

  function indices() {
    phase('indices', Math.min(180000, 20000 + e.ordre.length * 12000), vote);
  }

  function vote() {
    phase('vote', 30000, revele);
  }

  function revele() {
    const compte = new Map();
    for (const c of e.votes.values()) compte.set(c, (compte.get(c) || 0) + 1);
    const tries = [...compte].sort((a, b) => b[1] - a[1]);
    const max = tries[0]?.[1] || 0;
    const accuses = tries.filter(([, n]) => n === max && max > 0).map(([id]) => id);
    const attrapes = e.intrus.filter((id) => accuses.includes(id) && accuses.length <= e.intrus.length + 1);
    for (const [votant, cible] of e.votes) {
      if (!e.intrus.includes(votant) && e.intrus.includes(cible)) ajouter(e.scores, votant, 100);
    }
    for (const id of e.intrus) if (!attrapes.includes(id)) ajouter(e.scores, id, 250);
    e.resultat = { compte: tries.map(([id, n]) => ({ id, n })), accuses, attrapes, intrus: e.intrus, civil: e.civil, autre: e.autre };
    phase('resultat', 12000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'vote' && ctx.actifs().every((id) => e.votes.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'vu' && e.phase === 'mot') {
        e.vus.add(id);
        if (ctx.actifs().every((j) => e.vus.has(j))) indices();
        else ctx.maj();
      } else if (m.a === 'au-vote' && hote && e.phase === 'indices') vote();
      else if (m.a === 'vote' && e.phase === 'vote' && ctx.participants.includes(m.cible) && m.cible !== id) {
        e.votes.set(id, m.cible);
        if (ctx.actifs().every((j) => e.votes.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: paires.length, ordre: e.ordre, nbIntrus: e.intrus.length, nbVus: e.vus.size, nbVotes: e.votes.size, nbJoueurs: ctx.participants.length, candidats: ctx.participants };
      if (id) {
        v.monMot = e.mots.get(id);
        v.monVote = e.votes.get(id) ?? null;
        v.vu = e.vus.has(id);
      }
      if (e.resultat) {
        v.resultat = e.resultat;
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
