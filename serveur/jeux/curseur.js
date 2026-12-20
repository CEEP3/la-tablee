// Le Curseur : un joueur voit une position secrète sur une échelle (« Nul → Génial ») et donne un exemple ;
// les autres placent le curseur. Plus on est près, plus on marque.
import { ajouter, melanger, minuteur, texte } from './outils.js';

export const infos = {
  id: 'curseur',
  nom: 'Le Curseur',
  emoji: '🎚️',
  categorie: 'Ambiance',
  resume: 'Un indice, une échelle : placez le curseur au plus près de la cible secrète.',
  regle: 'À tour de rôle, un joueur voit une cible cachée sur une échelle (par exemple « Froid → Chaud ») et écrit un exemple qui tombe à cet endroit. Les autres placent le curseur : plus on est près, plus on marque (le donneur d’indice aussi).',
  min: 3,
  duree: '6 min',
};

const points = (ecart) => Math.max(0, Math.round(100 - ecart * 4));

export function creer(ctx) {
  const n = Math.min(Number(ctx.options.manches) || 6, Math.max(3, ctx.participants.length));
  const echelles = ctx.tirer('curseur', n);
  const devins = [];
  while (devins.length < n) devins.push(...melanger(ctx.participants));
  const e = { i: -1, phase: 'indice', fin: null, devin: null, cible: 50, indice: '', places: new Map(), gains: new Map(), scores: new Map(), minuterie: null };
  const phase = minuteur(ctx, e);

  function suivante() {
    e.i++;
    if (e.i >= n) return ctx.fin(e.scores);
    e.devin = devins[e.i];
    if (!ctx.connecte(e.devin)) e.devin = ctx.actifs()[0] || e.devin;
    e.cible = 5 + Math.floor(Math.random() * 91);
    e.indice = '';
    e.places = new Map();
    e.gains = new Map();
    phase('indice', 50000, placer);
  }

  function placer() {
    if (!e.indice) e.indice = '(pas d’indice… au hasard !)';
    phase('placer', 30000, revele);
  }

  function revele() {
    let total = 0;
    for (const [id, p] of e.places) {
      const g = points(Math.abs(p - e.cible));
      e.gains.set(id, g);
      ajouter(e.scores, id, g);
      total += g;
    }
    const moyenne = e.places.size ? Math.round(total / e.places.size) : 0;
    e.gains.set(e.devin, moyenne);
    ajouter(e.scores, e.devin, moyenne);
    phase('resultat', 9000, suivante);
  }

  const devineurs = () => ctx.actifs().filter((id) => id !== e.devin);

  return {
    demarrer: suivante,
    joueursChanges() {
      if (e.phase === 'indice' && !ctx.connecte(e.devin)) placer();
      else if (e.phase === 'placer' && devineurs().every((id) => e.places.has(id))) revele();
    },
    action(id, m, hote) {
      if (m.a === 'indice' && e.phase === 'indice' && id === e.devin) {
        e.indice = texte(m.texte, 50);
        if (e.indice) placer();
      } else if (m.a === 'placer' && e.phase === 'placer' && id !== e.devin) {
        const p = Math.max(0, Math.min(100, Number(m.p)));
        if (!Number.isFinite(p)) return;
        e.places.set(id, p);
        if (devineurs().every((j) => e.places.has(j))) revele();
        else ctx.maj();
      } else if (m.a === 'suivant' && hote && e.phase === 'resultat') suivante();
    },
    vue(id) {
      const ech = echelles[e.i];
      const v = { phase: e.phase, fin: e.fin, num: e.i + 1, total: n, gauche: ech[0], droite: ech[1], devin: e.devin, indice: e.indice, nbPlaces: e.places.size, nbJoueurs: ctx.participants.length - 1 };
      if (id === e.devin || e.phase === 'resultat') v.cible = e.cible;
      if (id) v.maPlace = e.places.get(id) ?? null;
      if (e.phase === 'resultat') {
        v.places = Object.fromEntries(e.places);
        v.gains = Object.fromEntries(e.gains);
        v.scores = Object.fromEntries(e.scores);
      }
      return v;
    },
  };
}
