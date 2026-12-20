// Le Juste Nombre : on estime un nombre, le plus proche gagne.
import { ajouter, minuteur, pointsParRang } from './outils.js';

export const infos = {
  id: 'juste-nombre',
  nom: 'Le Juste Nombre',
  emoji: '🎯',
  categorie: 'Questions',
  resume: 'Estime un nombre : le plus proche gagne la manche.',
  regle: 'Une question dont la réponse est un nombre. Tape ton estimation : le plus proche remporte le plus de points.',
  min: 2,
  duree: '4 min',
};

export function creer(ctx) {
  const questions = ctx.tirer('justeNombre', Number(ctx.options.questions) || 7);
  const e = { i: -1, phase: 'question', fin: null, reponses: new Map(), classement: [], scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= questions.length) return ctx.fin(e.scores);
    e.reponses = new Map();
    e.classement = [];
    phase('question', 25000, revele);
  }

  function revele() {
    const q = questions[e.i];
    const lignes = [...e.reponses].map(([id, v]) => ({ id, v, ecart: Math.abs(v - q.r) }));
    e.classement = pointsParRang(lignes, 'ecart', [100, 60, 40, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20], false);
    for (const l of e.classement) ajouter(e.scores, l.id, l.points);
    phase('reponse', 9000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'question' && ctx.actifs().every((id) => e.reponses.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'rep' && e.phase === 'question') {
        const v = Number(String(m.v).replace(',', '.').replace(/\s/g, ''));
        if (!Number.isFinite(v) || Math.abs(v) > 1e13) return;
        e.reponses.set(id, v);
        if (ctx.actifs().every((j) => e.reponses.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'reponse') suivante();
    },
    vue(id) {
      const q = questions[e.i];
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: questions.length, q: q.q, unite: q.u || '', nbReponses: e.reponses.size, nbJoueurs: ctx.participants.length };
      if (id) v.maReponse = e.reponses.get(id) ?? null;
      if (e.phase === 'reponse') {
        v.bonne = q.r;
        v.info = q.i || '';
        v.classement = e.classement.map((l) => ({ id: l.id, v: l.v, rang: l.rang, points: l.points }));
      }
      return v;
    },
  };
}
