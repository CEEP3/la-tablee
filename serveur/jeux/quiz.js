// Le Quiz éclair : questions à choix, la rapidité rapporte des points.
import { melanger, ajouter, minuteur } from './outils.js';

export const infos = {
  id: 'quiz',
  nom: 'Le Quiz éclair',
  emoji: '⚡',
  categorie: 'Questions',
  resume: 'Questions à choix : juste et vite, c’est plus de points.',
  regle: 'Une question, quatre réponses. Touche la bonne le plus vite possible : plus tu es rapide, plus tu marques.',
  min: 1,
  duree: '4 min',
};

const DUREE = 15000;

export function creer(ctx) {
  const n = Number(ctx.options.questions) || 10;
  const questions = ctx.tirer('quiz', n).map((q) => {
    const ordre = melanger([0, 1, 2, 3].slice(0, q.r.length));
    return { q: q.q, choix: ordre.map((i) => q.r[i]), bonne: ordre.indexOf(0), theme: q.t || '' };
  });
  const e = { i: -1, phase: 'question', fin: null, debut: 0, reponses: new Map(), gains: new Map(), scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= questions.length) return ctx.fin(e.scores);
    e.reponses = new Map();
    e.gains = new Map();
    e.debut = ctx.maintenant();
    phase('question', DUREE, revele);
  }

  function revele() {
    const q = questions[e.i];
    const total = ctx.echelle(DUREE);
    for (const [id, r] of e.reponses) {
      if (r.c === q.bonne) {
        const reste = Math.max(0, 1 - (r.t - e.debut) / total);
        const g = Math.round(500 + 500 * reste);
        e.gains.set(id, g);
        ajouter(e.scores, id, g);
      }
    }
    phase('reponse', 6000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'question' && ctx.actifs().every((id) => e.reponses.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'rep' && e.phase === 'question' && !e.reponses.has(id)) {
        const c = Number(m.c);
        if (!Number.isInteger(c) || c < 0 || c >= questions[e.i].choix.length) return;
        e.reponses.set(id, { c, t: ctx.maintenant() });
        if (ctx.actifs().every((j) => e.reponses.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'reponse') suivante();
    },
    vue(id) {
      const q = questions[e.i];
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: questions.length, q: q.q, theme: q.theme, choix: q.choix, nbReponses: e.reponses.size, nbJoueurs: ctx.participants.length };
      if (id) v.maReponse = e.reponses.get(id)?.c ?? null;
      if (e.phase === 'reponse') {
        v.bonne = q.bonne;
        v.repartition = q.choix.map((_, i) => [...e.reponses.values()].filter((r) => r.c === i).length);
        v.gains = Object.fromEntries(e.gains);
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
