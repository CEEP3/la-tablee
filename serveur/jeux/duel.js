// Les duels en direct (air hockey, ping-pong) : le serveur forme des tables de deux (le joueur en trop affronte
// un robot). À chaque table, un téléphone « arbitre » fait la physique et envoie l'état à l'autre (~20 fois par
// seconde) par le flux ; l'autre envoie sa raquette. Le serveur relaie, garde le chrono et les scores.
import { melanger, minuteur } from './outils.js';
import { LONGUEURS } from './arcade.js';

// d : { id, nom, emoji, resume, regle, duree, temps (ms), max (points d'un match), unite }
export function fabriquerDuel(d) {
  const infos = {
    id: d.id,
    nom: d.nom,
    emoji: d.emoji,
    categorie: 'Arcade',
    resume: d.resume,
    regle: d.regle,
    min: 1,
    duree: d.duree,
    unite: d.unite || 'pts',
    pleinEcran: true,
    arcade: true,
  };

  function creer(ctx) {
    const longueur = LONGUEURS[ctx.options.longueur] ? ctx.options.longueur : 'normal';
    const facteur = LONGUEURS[longueur];
    const ordre = melanger(ctx.participants);
    const tables = [];
    for (let i = 0; i < ordre.length; i += 2) tables.push([ordre[i], ordre[i + 1] ?? null]);
    const e = {
      phase: 'pret',
      fin: null,
      depart: null,
      minuterie: null,
      graine: 1 + Math.floor(Math.random() * 2147483000),
      scores: new Map(),
      finis: new Set(),
      majPrevue: null,
      fini: false,
    };
    const phase = minuteur(ctx, e);
    const tableDe = (id) => tables.find((t) => t.includes(id));
    // L'arbitre : le premier joueur de la table, ou l'autre s'il est parti.
    const chef = (t) => (ctx.connecte(t[0]) || !t[1] || !ctx.connecte(t[1]) ? t[0] : t[1]);
    const borne = (s) => Math.max(0, Math.min(d.max * Math.max(1, facteur), Math.round(Number(s)) || 0));

    function terminer() {
      if (e.fini) return;
      e.fini = true;
      ctx.fin(new Map(ctx.participants.map((id) => [id, e.scores.get(id) || 0])), { arcade: { unite: infos.unite } });
    }

    function verifierTousFinis() {
      const restants = ctx.participants.filter((id) => ctx.connecte(id) && !e.finis.has(id));
      if (e.phase === 'jeu' && restants.length === 0) {
        ctx.annuler(e.minuterie);
        e.minuterie = ctx.apres(2500, terminer);
      }
    }

    function majBientot() {
      if (e.majPrevue) return;
      e.majPrevue = ctx.apres(500, () => {
        e.majPrevue = null;
        ctx.maj();
      });
    }

    return {
      demarrer() {
        e.depart = ctx.maintenant() + ctx.echelle(3500);
        phase('pret', 3500, () => {
          phase('jeu', d.temps * facteur + 5000, terminer);
        });
      },
      joueursChanges() {
        ctx.maj();
        verifierTousFinis();
      },
      action(id, m) {
        const t = tableDe(id);
        if (!t || e.fini || e.phase !== 'jeu' || m.a !== 'score') return;
        const autre = t[0] === id ? t[1] : t[0];
        if (chef(t) === id) {
          // l'arbitre donne le score des deux joueurs de la table
          e.scores.set(id, borne(m.s));
          if (autre) e.scores.set(autre, borne(m.autre));
          if (m.fini) {
            e.finis.add(id);
            if (autre) e.finis.add(autre);
          }
        } else if (m.fini) e.finis.add(id);
        if (m.fini) {
          ctx.maj();
          verifierTousFinis();
        } else majBientot();
      },
      // Relais entre les deux téléphones d'une table (nombres seulement).
      flux(id, m) {
        const t = tableDe(id);
        const autre = t && (t[0] === id ? t[1] : t[0]);
        if (!autre || e.phase !== 'jeu') return;
        const nombres = (x, n) => (Array.isArray(x) ? x.slice(0, n).map((v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 10) / 10 : 0)) : undefined);
        ctx.flux({ type: 'duel', e: nombres(m.e, 12), m: nombres(m.m, 4), ev: typeof m.ev === 'string' ? m.ev.slice(0, 12) : undefined, de: id }, [autre]);
      },
      vue() {
        return {
          phase: e.phase,
          fin: e.fin,
          depart: e.depart,
          graine: e.graine,
          longueur,
          facteur,
          scores: Object.fromEntries(e.scores),
          finis: [...e.finis],
          joueurs: ctx.participants,
          tables: tables.map((t) => ({ joueurs: t, chef: chef(t) })),
        };
      },
    };
  }

  return { infos, creer };
}
