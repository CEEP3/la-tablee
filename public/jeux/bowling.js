// Le Bowling : la boule suit le doigt, on la lâche en glissant vers le haut. Une fin de geste en courbe donne de l'effet.
import { arcade, borner } from './arcade.js';
import { X1, X2, RB, YB, YFAUTE, totalBowling, nouvellesQuilles, remettreQuilles, pasBowling, lancerBoule, dessinerPiste2D } from './bowling-physique.js';
import { sceneBowling } from './bowling-scene.js';

export { totalBowling };

export const creer = arcade({
  emoji: '🎳',
  fond: '#2b1b10',
  unite: 'points',
  trois: true,
  partie(o) {
    const N = Math.max(3, Math.round(5 * o.facteur));
    const lancers = [];
    const marques = []; // par carreau : liste de symboles
    let carreau = 0;
    let boule = 0; // numéro de la boule dans le carreau
    let quilles = [];
    const b = { x: 500, y: YB, vx: 0, vy: 0, r: RB, m: 7, effet: 0, etat: 'pret', gouttiere: false, t: 0 };
    let doigt = null;
    let xDepart = 500;
    // Vue 3D « derrière la boule » si le téléphone sait faire, sinon la vue du dessus.
    let scene = null;
    let taille = null;
    if (o.canvas3d) {
      sceneBowling(o.canvas3d, o.couleur).then((s) => {
        if (!s) return;
        scene = s;
        if (taille) s.redimensionner(taille.W, taille.H);
      });
    }
    // Point 3D (x, y du jeu, hauteur h) → coordonnées 2D du dessin, pour poser les étincelles au bon endroit.
    function ecran(x, y, h = 60) {
      if (!scene || !taille) return { x, y };
      const p = scene.projeter(x, y, h);
      const ech = Math.min(taille.W / 1000, taille.H / o.H);
      return { x: (p.x * taille.W - (taille.W - 1000 * ech) / 2) / ech, y: (p.y * taille.H - (taille.H - o.H * ech) / 2) / ech };
    }

    function remettre(touteLaRangee) {
      quilles = remettreQuilles(quilles, touteLaRangee);
      Object.assign(b, { x: 500, y: YB, vx: 0, vy: 0, effet: 0, etat: 'pret', gouttiere: false, t: 0 });
    }
    quilles = nouvellesQuilles();
    o.info(`Carreau 1/${N}`);

    function fin() {
      const tombees = quilles.filter((q) => q.tombee && q.cetteFois).length;
      for (const q of quilles) q.cetteFois = false;
      lancers.push(tombees);
      marques[carreau] = marques[carreau] || [];
      const m = marques[carreau];
      const debout = quilles.filter((q) => !q.tombee).length;
      const dernier = carreau === N - 1;
      let symbole = tombees ? String(tombees) : '–';
      const premier = m.length === 0 || (dernier && (m[m.length - 1] === 'X' || m[m.length - 1] === '/'));
      if (tombees === 10 && premier) {
        symbole = 'X';
        o.feuArtifice(500, 600, 'STRIKE ! 🎳');
        o.pluie(60);
      } else if (debout === 0) {
        symbole = '/';
        o.annonce('SPARE !');
        o.son('bon');
        o.confettis(500, 650, 70);
        o.onde(500, 650, '#3ad1e6', 220);
      } else if (b.gouttiere && !tombees) o.annonce('Gouttière…', 1000);
      else {
        o.flotter(`${tombees} quille${tombees > 1 ? 's' : ''}`, 500, 600);
        if (tombees >= 7) o.confettis(500, 650, 25, 0.7);
      }
      m.push(symbole);
      o.fixer(totalBowling(lancers, N));
      // Suite : carreau suivant, deuxième boule, ou boules de bonus au dernier carreau.
      let suivant = false;
      let nouvelleRangee = false;
      if (!dernier) {
        if (symbole === 'X' || m.length === 2) suivant = true;
        nouvelleRangee = suivant;
      } else {
        const bonus = m[0] === 'X' || m[1] === '/' || m[1] === 'X';
        if (m.length === 3 || (m.length === 2 && !bonus)) {
          o.fini();
          return;
        }
        nouvelleRangee = debout === 0;
      }
      if (suivant) {
        carreau++;
        if (carreau >= N) return o.fini();
        boule = 0;
      } else boule++;
      o.info(`Carreau ${carreau + 1}/${N}`);
      setTimeout(() => remettre(nouvelleRangee), 700);
      b.etat = 'attente';
    }

    function etape(dt) {
      if (
        b.etat === 'roule' &&
        pasBowling(b, quilles, dt, (q) => {
          o.son(q.tombee ? 'clic' : 'pop');
          const e = ecran(q.x, q.y);
          o.etincelles(e.x, e.y, '#fff', 10, 500);
        })
      )
        fin();
    }

    return {
      redimensionner(W, H) {
        taille = { W, H };
        scene?.redimensionner(W, H);
      },
      detruire() {
        scene?.detruire();
      },
      bas(p) {
        if (b.etat !== 'pret' || (!scene && p.y < YFAUTE - 250)) return;
        doigt = p.id;
        xDepart = b.x;
      },
      bouge(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        if (scene) {
          // En 3D, on décale la boule en glissant le doigt de côté (n'importe où sur l'écran).
          b.x = borner(xDepart + (p.x - p.x0) * 0.7, X1 + RB, X2 - RB);
          return;
        }
        b.x = borner(p.x, X1 + RB, X2 - RB);
        b.y = borner(p.y, YFAUTE + RB, 1700);
      },
      haut(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        doigt = null;
        if (!lancerBoule(b, p)) {
          b.y = YB;
          return;
        }
        o.son('tir');
        o.vibrer(20);
      },
      dessiner(g, dt = 1 / 60) {
        if (scene) {
          scene.rendre({ b, quilles, dt });
          if (b.etat === 'pret') {
            g.fillStyle = 'rgba(0,0,0,0.45)';
            g.fillRect(150, 1560, 700, 120);
            g.fillStyle = '#fff';
            g.font = 'bold 36px system-ui';
            g.textAlign = 'center';
            g.fillText('↔ Glisse de côté pour viser', 500, 1605);
            g.fillText('↑ puis vers le haut pour lancer', 500, 1655);
          }
          feuille(g);
          return;
        }
        dessinerPiste2D(g, b, quilles, o.H, o.couleur);
        if (b.etat === 'pret') {
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.font = 'bold 40px system-ui';
          g.textAlign = 'center';
          g.fillText('↑ Glisse vers le haut pour lancer', 500, 1380);
        }
        feuille(g);
      },
      etape,
    };

    function feuille(g) {
        // Feuille de score
        const l = 1000 / N;
        for (let f = 0; f < N; f++) {
          g.fillStyle = f === carreau ? 'rgba(255,210,63,0.9)' : 'rgba(255,255,255,0.85)';
          g.fillRect(f * l + 4, 1715, l - 8, 75);
          g.fillStyle = '#222';
          g.font = 'bold 30px system-ui';
          g.textAlign = 'center';
          g.fillText((marques[f] || []).join(' '), f * l + l / 2, 1745);
          g.font = 'bold 26px system-ui';
          g.fillText(f < carreau || (f === carreau && b.etat === 'attente') ? String(totalBowling(lancers.slice(0), f + 1)) : '', f * l + l / 2, 1775);
        }
    }
  },
});
