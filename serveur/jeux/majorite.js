// La Majorité : réponse libre ; on marque si on répond comme beaucoup d'autres.
import { ajouter, minuteur, racine, texte } from './outils.js';

export const infos = {
  id: 'majorite',
  nom: 'La Majorité',
  emoji: '🐑',
  categorie: 'Votes',
  resume: 'Réponds comme tout le monde : les réponses les plus communes rapportent.',
  regle: '« Cite un fruit rouge. » Écris la réponse que les autres vont donner : plus ta réponse est partagée, plus tu marques. Être original ne rapporte rien !',
  min: 3,
  duree: '4 min',
};

export function creer(ctx) {
  const questions = ctx.tirer('majorite', Number(ctx.options.questions) || 7);
  const e = { i: -1, phase: 'ecrire', fin: null, reponses: new Map(), groupes: [], scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= questions.length) return ctx.fin(e.scores);
    e.reponses = new Map();
    e.groupes = [];
    phase('ecrire', 25000, revele);
  }

  function revele() {
    const groupes = new Map();
    for (const [id, rep] of e.reponses) {
      const cle = racine(rep);
      if (!cle) continue;
      if (!groupes.has(cle)) groupes.set(cle, { texte: rep, ids: [] });
      groupes.get(cle).ids.push(id);
    }
    e.groupes = [...groupes.values()].sort((a, b) => b.ids.length - a.ids.length);
    const max = e.groupes[0]?.ids.length || 0;
    for (const g of e.groupes) {
      if (g.ids.length < 2) continue;
      g.points = g.ids.length * 20 + (g.ids.length === max ? 50 : 0);
      for (const id of g.ids) ajouter(e.scores, id, g.points);
    }
    phase('resultat', 10000, suivante);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'ecrire' && ctx.actifs().every((id) => e.reponses.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'rep' && e.phase === 'ecrire') {
        const r = texte(m.texte, 30);
        if (!r) return;
        e.reponses.set(id, r);
        if (ctx.actifs().every((j) => e.reponses.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: questions.length, q: questions[e.i], nbReponses: e.reponses.size, nbJoueurs: ctx.participants.length };
      if (id) v.maReponse = e.reponses.get(id) ?? null;
      if (e.phase === 'resultat') {
        v.groupes = e.groupes.map((g) => ({ texte: g.texte, ids: g.ids, points: g.points || 0 }));
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
