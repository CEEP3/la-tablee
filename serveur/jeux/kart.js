// Le Grand Prix : course de karts vue du dessus, jouée en portrait.
// Chaque téléphone pilote son kart et envoie sa position ~12 fois par seconde ; le serveur relaie à tous,
// distribue les objets des boîtes, gère les projectiles, les robots, les tours et l'ordre d'arrivée.
import { CIRCUITS, circuitParId, construire, PAS } from '../../public/outils/circuits.js';
import { hasard, melanger } from './outils.js';

export const infos = {
  id: 'kart',
  nom: 'Le Grand Prix',
  emoji: '🏎️',
  categorie: 'Courses',
  resume: 'Course de karts en 3D : volant, pédales, et des objets à lancer sur les autres !',
  regle: 'Pouce gauche : pose-le et glisse-le à gauche ou à droite pour tourner. Pouce droit : Gaz pour accélérer, Frein pour freiner (et reculer à l’arrêt). Roule sur les boîtes ❓ pour gagner un objet, puis touche le bouton rond pour le lancer. Le bouton 🎥 change de caméra. Le premier qui boucle les tours gagne !',
  pleinEcran: true,
  min: 1,
  duree: '3 min',
  pasSurprise: false,
};

const VMAX = 340;
const ROBOTS = [
  { pseudo: 'Turbo-Mamie', emoji: '👵', couleur: '#b5b5b5' },
  { pseudo: 'Robert le Robot', emoji: '🤖', couleur: '#7d8597' },
  { pseudo: 'Captain Caillou', emoji: '🪨', couleur: '#a68a64' },
];
export const OBJETS = { huile: '🛢️', fusee: '🚀', guepe: '🐝', turbo: '⚡', bouclier: '🛡️' };
const DUREE_OBJET = { huile: 60000, fusee: 2200, guepe: 7000 };

// Objet tiré selon la place : les premiers ont des objets de défense, les derniers de quoi revenir.
function tirerObjet(place) {
  const tables = [
    [['huile', 45], ['fusee', 25], ['bouclier', 30]],
    [['huile', 20], ['fusee', 30], ['guepe', 20], ['turbo', 20], ['bouclier', 10]],
    [['fusee', 20], ['guepe', 35], ['turbo', 45]],
  ];
  const table = tables[place < 0.25 ? 0 : place < 0.7 ? 1 : 2];
  let r = Math.random() * table.reduce((s, [, p]) => s + p, 0);
  for (const [o, p] of table) if ((r -= p) < 0) return o;
  return table[0][0];
}

export function creer(ctx) {
  const def = ctx.options.circuit && ctx.options.circuit !== 'hasard' ? circuitParId(ctx.options.circuit) : hasard(CIRCUITS);
  const c = construire(def);
  const TOURS = c.tours;
  const joueurs = ctx.participants;
  const nbRobots = ctx.options.robots === false || ctx.options.robots === 'non' ? 0 : Math.max(0, Math.min(3, 4 - joueurs.length));
  const robots = ROBOTS.slice(0, nbRobots).map((r, i) => ({ ...r, id: 'r' + (i + 1), vitesse: VMAX * (0.74 + i * 0.05 + Math.random() * 0.04), decal: 0, phaseDecal: Math.random() * 6 }));
  const ordreGrille = melanger([...joueurs, ...robots.map((r) => r.id)]);
  const grille = Object.fromEntries(ordreGrille.map((id, g) => [id, g]));
  const e = {
    phase: 'grille',
    fin: null,
    depart: 0,
    karts: new Map(), // id -> [x, y, a, v, p, f]
    tours: new Map(), // id -> { n, dernier }
    arrivees: [],
    objetsTenus: new Map(), // id -> objet en main
    boites: c.boites.map(() => 0),
    projectiles: new Map(),
    compteur: 0,
    minuterie: null,
    diffusion: null,
    finCourse: null,
  };

  for (const id of ordreGrille) {
    const g = c.grille[grille[id]];
    e.karts.set(id, [g.x, g.y, g.a, 0, (g.k - c.n) / c.n, 0]);
    e.tours.set(id, { n: 0, dernier: 0 });
  }
  for (const r of robots) r.dist = (c.grille[grille[r.id]].k - c.n) * PAS;

  function demarrer() {
    e.depart = ctx.maintenant() + ctx.echelle(5000);
    e.phase = 'grille';
    e.fin = e.depart;
    e.minuterie = ctx.apres(5000, () => {
      e.phase = 'course';
      e.fin = ctx.maintenant() + 5 * 60_000;
      e.minuterie = ctx.apres((5 * 60_000) / ctx.echelle(1) / 1, terminer);
      ctx.maj();
    });
    let precedent = ctx.maintenant();
    e.diffusion = ctx.chaque(90, () => {
      const t = ctx.maintenant();
      bougerRobots(Math.min(0.3, (t - precedent) / 1000));
      precedent = t;
      for (const [id, p] of e.projectiles) if (t - p.h > DUREE_OBJET[p.o]) e.projectiles.delete(id);
      const k = [];
      for (const [id, s] of e.karts) k.push([id, Math.round(s[0]), Math.round(s[1]), Math.round(s[2] * 100) / 100, Math.round(s[3]), Math.round(s[4] * 1000) / 1000, s[5]]);
      ctx.flux({ type: 'karts', h: t, k });
    });
    ctx.maj();
  }

  function bougerRobots(dt) {
    if (e.phase !== 'course') return;
    for (const r of robots) {
      if (e.arrivees.some((a) => a.id === r.id)) continue;
      r.dist += r.vitesse * dt * (0.92 + 0.08 * Math.sin(ctx.maintenant() / 1300 + r.phaseDecal));
      const i = ((Math.floor(r.dist / PAS) % c.n) + c.n) % c.n;
      const decal = Math.sin(ctx.maintenant() / 2100 + r.phaseDecal) * c.largeur * 0.22;
      const nx = -Math.sin(c.ang[i]);
      const ny = Math.cos(c.ang[i]);
      const prog = r.dist / c.longueur;
      e.karts.set(r.id, [c.x[i] + nx * decal, c.y[i] + ny * decal, c.ang[i], r.vitesse, prog, 0]);
      if (prog >= TOURS) arrivee(r.id);
    }
  }

  function classementProvisoire() {
    return [...e.karts]
      .map(([id, s]) => {
        const a = e.arrivees.findIndex((x) => x.id === id);
        return { id, cle: a >= 0 ? 1e6 - a : s[4] };
      })
      .sort((a, b) => b.cle - a.cle)
      .map((x) => x.id);
  }

  function arrivee(id) {
    if (e.arrivees.some((a) => a.id === id)) return;
    e.arrivees.push({ id, temps: ctx.maintenant() - e.depart });
    const humainsArrives = e.arrivees.filter((a) => !a.id.startsWith('r')).length;
    if (humainsArrives === 1 && !e.finCourse && !id.startsWith('r')) {
      // Premier humain arrivé : les autres ont 30 secondes pour finir.
      e.finCourse = true;
      ctx.annuler(e.minuterie);
      e.fin = ctx.maintenant() + ctx.echelle(30000);
      e.minuterie = ctx.apres(30000, terminer);
    }
    if (ctx.actifs().every((j) => e.arrivees.some((a) => a.id === j))) {
      ctx.annuler(e.minuterie);
      e.fin = ctx.maintenant() + 2500;
      e.minuterie = ctx.apres(2500 / ctx.echelle(1), terminer);
    }
    ctx.maj();
  }

  function terminer() {
    const ordre = classementProvisoire();
    const scores = new Map();
    ordre.forEach((id, rang) => {
      if (!id.startsWith('r')) scores.set(id, 1000 - rang);
    });
    const details = {
      course: ordre.map((id, rang) => {
        const a = e.arrivees.find((x) => x.id === id);
        const r = robots.find((x) => x.id === id);
        return { id, rang: rang + 1, temps: a ? a.temps : null, robot: r ? { pseudo: r.pseudo, emoji: r.emoji } : null };
      }),
      circuit: def.nom,
    };
    ctx.fin(scores, details);
  }

  function place(id) {
    const ordre = classementProvisoire();
    return ordre.length > 1 ? ordre.indexOf(id) / (ordre.length - 1) : 0.5;
  }

  return {
    demarrer,
    joueursChanges() {
      if (e.phase === 'course' && ctx.actifs().length && ctx.actifs().every((j) => e.arrivees.some((a) => a.id === j))) terminer();
    },
    flux(id, m) {
      const s = e.karts.get(id);
      if (!s) return;
      if (m.a === 'pos') {
        const x = Number(m.x);
        const y = Number(m.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        s[0] = Math.max(-5000, Math.min(9000, x));
        s[1] = Math.max(-5000, Math.min(9000, y));
        s[2] = Number(m.an) || 0;
        s[3] = Math.max(0, Math.min(800, Number(m.v) || 0));
        s[4] = Math.max(-1, Math.min(TOURS + 1, Number(m.p) || 0));
        s[5] = Number(m.f) & 15; // 1 = tête-à-queue, 2 = turbo, 4 = bouclier, 8 = arrivé
      } else if (m.a === 'boite') {
        const i = Number(m.i);
        const b = c.boites[i];
        if (!b || e.phase !== 'course' || e.boites[i] > ctx.maintenant() || e.objetsTenus.get(id)) return;
        if (Math.hypot(b.x - s[0], b.y - s[1]) > 140) return;
        e.boites[i] = ctx.maintenant() + 3000;
        const o = tirerObjet(place(id));
        e.objetsTenus.set(id, o);
        ctx.flux({ type: 'boites', b: e.boites, h: ctx.maintenant() });
        ctx.flux({ type: 'objet-recu', o }, [id]);
      } else if (m.a === 'lancer') {
        const o = e.objetsTenus.get(id);
        if (!o || m.o !== o) return;
        e.objetsTenus.delete(id);
        if (o === 'turbo' || o === 'bouclier') return;
        const pid = 'o' + ++e.compteur;
        let cible = null;
        if (o === 'guepe') {
          const ordre = classementProvisoire();
          const k = ordre.indexOf(id);
          cible = k > 0 ? ordre[k - 1] : null;
        }
        const p = { id: pid, o, x: Number(m.x) || s[0], y: Number(m.y) || s[1], an: Number(m.an) || s[2], par: id, cible, h: ctx.maintenant() };
        e.projectiles.set(pid, p);
        ctx.flux({ type: 'projectile', p });
      } else if (m.a === 'touche') {
        const p = e.projectiles.get(String(m.id));
        if (!p) return;
        e.projectiles.delete(p.id);
        ctx.flux({ type: 'touche', id: p.id, victime: id, par: p.par });
      } else if (m.a === 'tour' && e.phase === 'course') {
        const t = e.tours.get(id);
        const n = Number(m.n);
        const maintenant = ctx.maintenant();
        // Un tour plus rapide que ce que permet la vitesse maximale avec turbo : refusé.
        const minimum = ctx.echelle((c.longueur / (VMAX * 1.7)) * 1000 * 0.9);
        if (n !== t.n + 1 || maintenant - (t.dernier || e.depart) < minimum) return;
        t.n = n;
        t.dernier = maintenant;
        if (n >= TOURS) arrivee(id);
        else ctx.maj();
      }
    },
    action() {},
    vue(id) {
      const coureurs = ordreGrille.map((k) => {
        const r = robots.find((x) => x.id === k);
        return r ? { id: k, pseudo: r.pseudo, emoji: r.emoji, couleur: r.couleur, robot: true } : { id: k, ...ctx.infos(k) };
      });
      const v = {
        phase: e.phase,
        fin: e.fin,
        depart: e.depart,
        circuit: def.id,
        tours: TOURS,
        coureurs,
        grille,
        toursFaits: Object.fromEntries([...e.tours].map(([k, t]) => [k, t.n])),
        arrivees: e.arrivees,
        boites: e.boites,
        projectiles: [...e.projectiles.values()],
      };
      if (id) v.monObjet = e.objetsTenus.get(id) || null;
      return v;
    },
  };
}
