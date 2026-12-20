// Moteur commun « chacun écrit (ou dessine), puis tout le monde vote pour sa préférée ».
// Sert à La Phrase à trou, au Mot mystère (avec la vraie définition cachée parmi les fausses) et au Dessin express.
import { ajouter, melanger, minuteur, normaliser, texte } from './outils.js';
import { validerDessin, envoyerDessins } from './dessins.js';

// cfg : { cle, manches, dureeEcrire, dureeVote, verite, dessin, max }
export function creerEcrireVoter(ctx, cfg) {
  const items = ctx.tirer(cfg.cle, Number(ctx.options.manches) || cfg.manches);
  const e = {
    i: -1,
    phase: 'ecrire',
    fin: null,
    reponses: new Map(), // id -> texte ou dessin
    brouillons: new Map(),
    options: [], // [{ k, auteur }]
    votes: new Map(), // votant -> k
    gains: new Map(),
    scores: new Map(),
    minuterie: null,
  };
  const phase = minuteur(ctx, e);
  const cleDe = (id) => `m${e.i}-${id}`;

  function suivante() {
    e.i++;
    if (e.i >= items.length) return ctx.fin(e.scores);
    e.reponses = new Map();
    e.brouillons = new Map();
    e.options = [];
    e.votes = new Map();
    e.gains = new Map();
    phase('ecrire', cfg.dureeEcrire, versVote);
  }

  function versVote() {
    if (cfg.dessin) for (const [id, d] of e.brouillons) if (!e.reponses.has(id) && d.traits.length) e.reponses.set(id, d);
    const opts = [...e.reponses.keys()].map((id) => ({ k: cleDe(id), auteur: id }));
    if (cfg.verite) opts.push({ k: `m${e.i}-vrai`, auteur: null });
    e.options = melanger(opts);
    if (e.options.length < 2) return phase('resultat', 6000, suivante);
    phase('voter', cfg.dureeVote, compter);
    ctx.flux({ type: 'options' });
  }

  function compter() {
    const recus = new Map();
    for (const [votant, k] of e.votes) {
      const o = e.options.find((x) => x.k === k);
      if (!o) continue;
      if (o.auteur === null) {
        ajouter(e.gains, votant, 150);
      } else {
        recus.set(o.auteur, (recus.get(o.auteur) || 0) + 1);
      }
    }
    const max = Math.max(0, ...recus.values());
    for (const [auteur, n] of recus) ajouter(e.gains, auteur, n * 100 + (n === max ? 50 : 0));
    for (const [id, g] of e.gains) ajouter(e.scores, id, g);
    phase('resultat', 12000, suivante);
  }

  function peutVoter(id) {
    return e.options.some((o) => o.auteur !== id);
  }

  return {
    demarrer: suivante,
    joueursChanges() {
      const actifs = ctx.actifs();
      if (e.phase === 'ecrire' && actifs.every((id) => e.reponses.has(id))) versVote();
      else if (e.phase === 'voter' && actifs.every((id) => e.votes.has(id) || !peutVoter(id))) compter();
    },
    action(id, m, hote) {
      if (e.phase === 'ecrire' && (m.a === 'rep' || m.a === 'brouillon')) {
        let r;
        if (cfg.dessin) r = validerDessin(m.dessin);
        else {
          r = texte(m.texte, cfg.max || 90);
          if (cfg.verite && normaliser(r) === normaliser(items[e.i].d)) r = r + ' ';
        }
        if (!r || (cfg.dessin && !r.traits.length && m.a === 'brouillon')) return;
        if (m.a === 'brouillon') {
          e.brouillons.set(id, r);
          return;
        }
        e.reponses.set(id, r);
        if (ctx.actifs().every((j) => e.reponses.has(j))) versVote();
        else ctx.maj();
      } else if (m.a === 'vote' && e.phase === 'voter') {
        const o = e.options.find((x) => x.k === m.k);
        if (!o || o.auteur === id) return;
        e.votes.set(id, o.k);
        if (ctx.actifs().every((j) => e.votes.has(j) || !peutVoter(j))) compter();
        else ctx.maj();
      } else if (m.a === 'dessins' && cfg.dessin) {
        envoyerDessins(ctx, id, m.cles, (k) => {
          const o = e.options.find((x) => x.k === k);
          return o && o.auteur ? e.reponses.get(o.auteur) : null;
        });
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const item = items[e.i];
      const v = {
        phase: e.phase,
        fin: e.fin,
        num: e.i + 1,
        total: items.length,
        sujet: cfg.verite ? item.m : item,
        nbReponses: e.reponses.size,
        nbVotes: e.votes.size,
        nbJoueurs: ctx.participants.length,
      };
      if (id) {
        v.aRepondu = e.reponses.has(id);
        if (!cfg.dessin && e.reponses.has(id)) v.maReponse = e.reponses.get(id);
        v.monVote = e.votes.get(id) ?? null;
      }
      if (e.phase === 'voter' || e.phase === 'resultat') {
        v.options = e.options.map((o) => ({
          k: o.k,
          texte: cfg.dessin ? undefined : o.auteur === null ? item.d : e.reponses.get(o.auteur),
          mienne: id !== null && o.auteur === id,
        }));
      }
      if (e.phase === 'resultat') {
        v.options = v.options.map((o) => {
          const src = e.options.find((x) => x.k === o.k);
          return { ...o, auteur: src.auteur, vrai: src.auteur === null, votants: [...e.votes].filter(([, k]) => k === o.k).map(([vid]) => vid) };
        });
        v.gains = Object.fromEntries(e.gains);
        v.scores = Object.fromEntries(e.scores);
        if (cfg.verite) v.definition = item.d;
      }
      return v;
    },
  };
}
