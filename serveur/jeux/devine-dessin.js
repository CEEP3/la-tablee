// Devine mon dessin : un joueur dessine en direct, les autres tapent leurs réponses ; les plus rapides marquent.
import { ajouter, melanger, minuteur, normaliser, distance, texte } from './outils.js';

export const infos = {
  id: 'devine-dessin',
  nom: 'Devine mon dessin',
  emoji: '🎨',
  categorie: 'Dessin',
  resume: 'Un joueur dessine en direct, les autres devinent le plus vite possible.',
  regle: 'À tour de rôle, un joueur choisit un mot et le dessine (sans lettres ni chiffres !). Les autres tapent leurs propositions : plus tu trouves vite, plus tu marques. Le dessinateur marque pour chaque joueur qui trouve.',
  min: 2,
  duree: '8 min',
};

const DUREE = 80000;

export function creer(ctx) {
  const n = Math.min(ctx.participants.length, Number(ctx.options.manches) || 8);
  const dessinateurs = melanger(ctx.participants).slice(0, n);
  const mots = ctx.tirer('dessin', n * 3 + 3);
  const e = { i: -1, phase: 'choix', fin: null, debut: 0, dessinateur: null, propositions: [], mot: null, traits: [], trouves: [], fil: [], gains: new Map(), scores: new Map(), minuterie: null, indices: [] };
  const phase = minuteur(ctx, e);
  const devineurs = () => ctx.actifs().filter((id) => id !== e.dessinateur);

  function suivante() {
    e.i++;
    if (e.i >= n) return ctx.fin(e.scores);
    e.dessinateur = dessinateurs[e.i];
    if (!ctx.connecte(e.dessinateur)) {
      const remplacant = ctx.actifs().find((id) => !dessinateurs.slice(0, e.i).includes(id));
      if (remplacant) e.dessinateur = remplacant;
    }
    e.propositions = mots.slice(e.i * 3, e.i * 3 + 3);
    e.mot = null;
    e.traits = [];
    e.trouves = [];
    e.fil = [];
    e.nbFil = 0;
    e.gains = new Map();
    e.indices = [];
    phase('choix', 15000, () => choisir(0));
  }

  function choisir(k) {
    e.mot = e.propositions[k] || e.propositions[0];
    e.debut = ctx.maintenant();
    // Deux lettres dévoilées en cours de route, pour aider.
    const lettres = [...e.mot].map((c, i) => i).filter((i) => /[a-zà-ÿ]/i.test(e.mot[i]));
    e.indices = melanger(lettres).slice(0, Math.min(2, Math.max(0, lettres.length - 2)));
    phase('dessin', DUREE, revele);
    ctx.apres(DUREE * 0.5 + 50, ctx.maj);
    ctx.apres(DUREE * 0.75 + 50, ctx.maj);
    ctx.flux({ type: 'effacer' });
  }

  function revele() {
    for (const [id, g] of e.gains) ajouter(e.scores, id, g);
    phase('revele', 6000, suivante);
  }

  function masque() {
    const ecoule = (ctx.maintenant() - e.debut) / ctx.echelle(DUREE);
    const visibles = new Set(e.indices.slice(0, ecoule > 0.75 ? 2 : ecoule > 0.5 ? 1 : 0));
    return [...e.mot].map((c, i) => (/[a-zà-ÿ]/i.test(c) && !visibles.has(i) ? '_' : c)).join('');
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'dessin' && !ctx.connecte(e.dessinateur)) revele();
      else if (e.phase === 'dessin' && devineurs().length && devineurs().every((id) => e.trouves.includes(id))) revele();
    },
    flux(id, m) {
      if (id !== e.dessinateur || e.phase !== 'dessin') return;
      if (m.a === 'seg') {
        // Morceau d'un trait en cours : { n: numéro du trait, c, w, p: [x, y, …] }
        const k = Number(m.n);
        if (!Number.isInteger(k) || k < 0 || k > 800 || k > e.traits.length) return;
        const p = Array.isArray(m.p) ? m.p.slice(0, 400).map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0)))) : [];
        if (p.length % 2) p.pop();
        if (k === e.traits.length) e.traits.push({ c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#222222', w: Math.max(1, Math.min(80, Number(m.w) || 8)), p: [] });
        const t = e.traits[k];
        if (t.p.length + p.length > 6000) return;
        t.p.push(...p);
        ctx.flux({ type: 'seg', n: k, c: t.c, w: t.w, p });
      } else if (m.a === 'annuler') {
        e.traits.pop();
        ctx.flux({ type: 'dessin', d: { traits: e.traits } });
      } else if (m.a === 'effacer') {
        e.traits = [];
        ctx.flux({ type: 'effacer' });
      }
    },
    action(id, m, hote) {
      if (m.a === 'choisir' && e.phase === 'choix' && id === e.dessinateur) choisir(Number(m.k) || 0);
      else if (m.a === 'devine' && e.phase === 'dessin' && id !== e.dessinateur && !e.trouves.includes(id)) {
        const s = texte(m.texte, 40);
        if (!s) return;
        const a = normaliser(s);
        const b = normaliser(e.mot);
        if (a === b) {
          const reste = Math.max(0, 1 - (ctx.maintenant() - e.debut) / ctx.echelle(DUREE));
          e.gains.set(id, Math.round(100 + 200 * reste) + (e.trouves.length === 0 ? 50 : 0));
          ajouter(e.gains, e.dessinateur, 60);
          e.trouves.push(id);
          e.fil.push({ id, trouve: true });
          e.nbFil++;
          if (devineurs().every((j) => e.trouves.includes(j))) return revele();
        } else {
          const presque = b.length > 3 && distance(a, b) <= (b.length > 7 ? 2 : 1);
          if (presque) ctx.flux({ type: 'presque', texte: s }, [id]);
          else {
            e.fil.push({ id, texte: s });
            e.nbFil++;
          }
        }
        if (e.fil.length > 40) e.fil = e.fil.slice(-40);
        ctx.maj();
      } else if (m.a === 'dessins') {
        if (e.phase === 'dessin' || e.phase === 'revele') ctx.flux({ type: 'dessin', d: { traits: e.traits } }, [id]);
      } else if (m.a === 'suivant' && hote && e.phase === 'revele') suivante();
    },
    vue(id) {
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: n, dessinateur: e.dessinateur, trouves: e.trouves, fil: e.fil, nbFil: e.nbFil, nbDevineurs: ctx.participants.length - 1 };
      if (e.phase === 'choix' && id === e.dessinateur) v.propositions = e.propositions;
      if (e.phase === 'dessin') v.masque = id === e.dessinateur || e.trouves.includes(id) ? e.mot : masque();
      if (e.phase === 'revele') {
        v.mot = e.mot;
        v.gains = Object.fromEntries(e.gains);
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
