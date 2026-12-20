// Le Bowling chacun son tour : quand c'est mon tour, je lance (la physique tourne sur mon téléphone et part
// en direct chez les autres) ; sinon, je regarde la boule de celui qui lance, en 3D. Feuille de score de la piste en bas.
import { arcade, borner, rondRect } from './arcade.js';
import { sceneBowling } from './bowling-scene.js';
import { X1, X2, RB, YB, nouvellesQuilles, remettreQuilles, nouvelleBoule, pasBowling, lancerBoule, dessinerPiste2D, marquesBowling, totalBowling } from './bowling-physique.js';

const ETATS = ['pret', 'roule', 'attente'];

// Feuilles de score d'une piste (téléphone et grand écran).
function feuilles(g, x0, y0, l, piste, v, joueur, moi, hLigne = 62) {
  const N = v.carreaux;
  const nom = 190;
  const c = (l - nom - 90) / N;
  piste.joueurs.forEach((id, k) => {
    const y = y0 + k * hLigne;
    const j = joueur(id);
    const actif = piste.actif === id;
    g.fillStyle = actif ? 'rgba(255,210,63,0.95)' : id === moi ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.8)';
    rondRect(g, x0, y, l, hLigne - 6, 10);
    g.fill();
    g.fillStyle = '#222';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.round(hLigne * 0.42)}px system-ui`;
    g.fillText(`${j?.emoji || '🙂'} ${(j?.pseudo || '?').slice(0, 8)}`, x0 + 10, y + hLigne / 2 - 3);
    const lancers = piste.lancers[id] || [];
    const m = marquesBowling(lancers, N);
    g.textAlign = 'center';
    g.font = `bold ${Math.round(hLigne * 0.36)}px system-ui`;
    for (let f = 0; f < N; f++) {
      const x = x0 + nom + f * c;
      g.strokeStyle = 'rgba(0,0,0,0.2)';
      g.lineWidth = 2;
      g.strokeRect(x, y + 4, c - 2, hLigne - 14);
      g.fillStyle = (m[f] || []).includes('X') ? '#d62828' : '#222';
      g.fillText((m[f] || []).join(' '), x + c / 2, y + hLigne / 2 - 3);
    }
    g.font = `900 ${Math.round(hLigne * 0.45)}px system-ui`;
    g.fillStyle = '#222';
    g.fillText(totalBowling(lancers, N), x0 + l - 45, y + hLigne / 2 - 3);
  });
}

export const creer = arcade({
  emoji: '🎳',
  fond: '#140b24',
  unite: 'pts',
  trois: true,
  // Grand écran : les feuilles de score de toutes les pistes.
  ecran(g, l, h, lignes, dt, v) {
    if (!v.pistes) return;
    const joueurs = new Map(lignes.map((x) => [x.id, x]));
    const hLigne = Math.min(54, (h - 20) / v.pistes.reduce((n, p) => n + p.joueurs.length + 1, 0));
    let y = 10;
    v.pistes.forEach((p, i) => {
      g.fillStyle = '#fff';
      g.font = `bold ${Math.round(hLigne * 0.5)}px system-ui`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`Piste ${i + 1}`, 10, y + hLigne / 2);
      y += hLigne;
      feuilles(g, 10, y, l - 20, p, v, (id) => joueurs.get(id), null, hLigne);
      y += p.joueurs.length * hLigne;
    });
  },
  partie(o) {
    const piste = () => o.etat.pistes?.find((p) => p.joueurs.includes(o.moi));
    const iPiste = () => o.etat.pistes?.findIndex((p) => p.joueurs.includes(o.moi));
    let quilles = nouvellesQuilles();
    let b = nouvelleBoule();
    let monTour = null; // numéro du tour où je lance
    let doigt = null;
    let xDepart = 500;
    let envoi = 0;
    // ce que je vois quand un autre lance
    const vu = { b: nouvelleBoule(), quilles: [], couleur: null };
    const connus = new Map(); // nombre de lancers déjà vus par joueur (pour les effets)
    let scene = null;
    let taille = null;
    if (o.canvas3d) {
      sceneBowling(o.canvas3d, o.couleur).then((s) => {
        if (!s) return;
        scene = s;
        if (taille) s.redimensionner(taille.W, taille.H);
      });
    }

    function jeLance() {
      const p = piste();
      return !!p && p.actif === o.moi && monTour === p.tour;
    }

    function surMaj(v) {
      const p = piste();
      if (!p || v.phase !== 'jeu') return;
      // Effets quand une boule vient d'être comptée (pour tout le monde)
      for (const id of p.joueurs) {
        const l = p.lancers[id] || [];
        const avant = connus.get(id) ?? l.length;
        if (l.length > avant) {
          const m = marquesBowling(l, v.carreaux).flat();
          const dernier = m[m.length - 1];
          const qui = id === o.moi ? '' : ` de ${o.autres().find((x) => x.id === id)?.pseudo || '?'}`;
          if (dernier === 'X') o.feuArtifice(500, 600, `STRIKE${qui} ! 🎳`);
          else if (dernier === '/') {
            o.annonce(`SPARE${qui} !`);
            o.son('bon');
            o.confettis(500, 650, 60);
          } else o.flotter(`${l[l.length - 1]} quille${l[l.length - 1] > 1 ? 's' : ''}`, 500, 600);
        }
        connus.set(id, l.length);
      }
      if (p.actif === o.moi && monTour !== p.tour) {
        // À moi : nouvelle rangée, ou les quilles encore debout de ma première boule
        const debout = quilles.filter((q) => !q.tombee).length;
        if (p.nouvelle) quilles = nouvellesQuilles();
        else if (debout !== p.debout) quilles = nouvellesQuilles().slice(10 - p.debout);
        else quilles = remettreQuilles(quilles, false);
        b = nouvelleBoule();
        monTour = p.tour;
        scene?.couleurBoule(o.couleur);
        if (p.nouvelle) {
          o.annonce('À toi de lancer ! 🎳', 1500);
          o.vibrer([40, 40, 40]);
          o.son('pret');
        }
      } else if (p.actif !== o.moi) {
        monTour = null;
        const j = o.autres().find((x) => x.id === p.actif);
        if (j && vu.couleur !== j.couleur) {
          vu.couleur = j.couleur;
          scene?.couleurBoule(j.couleur);
        }
        if (p.nouvelle) {
          vu.quilles = nouvellesQuilles();
          Object.assign(vu.b, nouvelleBoule());
        }
      }
      o.fixer(totalBowling(p.lancers[o.moi] || [], v.carreaux));
      o.info(p.actif ? (p.actif === o.moi ? 'À toi de lancer !' : `Au tour de ${o.autres().find((x) => x.id === p.actif)?.pseudo || '?'}`) : 'Partie terminée');
    }

    function diffuser() {
      const q = new Array(40).fill(0);
      for (const x of quilles) {
        q[x.i * 4] = x.x;
        q[x.i * 4 + 1] = x.y;
        q[x.i * 4 + 2] = x.tombee ? 2 : 1;
        q[x.i * 4 + 3] = Math.round((x.ang || 0) * 100);
      }
      o.versAdversaire({ b: [b.x, b.y, ETATS.indexOf(b.etat), b.gouttiere ? 1 : 0], q });
    }

    function finLancer() {
      const tombees = quilles.filter((q) => q.tombee && q.cetteFois).length;
      for (const q of quilles) q.cetteFois = false;
      b.etat = 'attente';
      diffuser();
      const p = piste();
      o.action({ a: 'lancer', n: tombees, tour: p?.tour });
      if (b.gouttiere && !tombees) o.annonce('Gouttière…', 1000);
    }

    function quillesParPlace(liste) {
      const places = new Array(10).fill(null);
      for (const q of liste) places[q.i] = q;
      return places;
    }

    return {
      maj: surMaj,
      recevoir(m) {
        if (m.type !== 'bowling' || m.piste !== iPiste() || jeLance()) return;
        const [x, y, et, gout] = m.b;
        vu.cible = { x, y };
        vu.b.etat = ETATS[et] || 'pret';
        vu.b.gouttiere = !!gout;
        if (vu.b.etat === 'pret' && Math.abs(vu.b.y - y) > 300) Object.assign(vu.b, { x, y });
        const l = [];
        for (let i = 0; i < 10; i++) {
          const f = m.q[i * 4 + 2];
          if (!f) continue;
          l.push({ i, x: m.q[i * 4], y: m.q[i * 4 + 1], tombee: f === 2, ang: m.q[i * 4 + 3] / 100 });
        }
        vu.quilles = l;
      },
      redimensionner(W, H) {
        taille = { W, H };
        scene?.redimensionner(W, H);
      },
      detruire() {
        scene?.detruire();
      },
      bas(p) {
        if (!jeLance() || b.etat !== 'pret') return;
        doigt = p.id;
        xDepart = b.x;
      },
      bouge(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        if (scene) b.x = borner(xDepart + (p.x - p.x0) * 0.7, X1 + RB, X2 - RB);
        else b.x = borner(p.x, X1 + RB, X2 - RB);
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
        diffuser();
      },
      etape(dt) {
        if (jeLance()) {
          if (b.etat === 'roule' && pasBowling(b, quilles, dt, (q) => o.son(q.tombee ? 'clic' : 'pop'))) finLancer();
          envoi += dt;
          if (envoi > (b.etat === 'roule' ? 0.066 : 0.25)) {
            envoi = 0;
            diffuser();
          }
        } else if (vu.cible) {
          // la boule de l'autre glisse vers sa dernière position connue
          const k = Math.min(1, dt * 14);
          vu.b.x += (vu.cible.x - vu.b.x) * k;
          vu.b.y += (vu.cible.y - vu.b.y) * k;
        }
      },
      dessiner(g, dt = 1 / 60) {
        const moiLance = jeLance();
        const bb = moiLance ? b : vu.b;
        const qq = moiLance ? quilles : vu.quilles;
        if (scene) scene.rendre({ b: bb, quilles: quillesParPlace(qq), dt });
        else dessinerPiste2D(g, bb, qq, o.H, moiLance ? o.couleur : vu.couleur || '#888');
        const p = piste();
        const v = o.etat;
        if (!p) return;
        // Bandeau : qui lance, et le temps qui reste
        const reste = p.echeance ? Math.max(0, Math.ceil((p.echeance - o.maintenant()) / 1000)) : 0;
        if (p.actif) {
          const j = o.autres().find((x) => x.id === p.actif);
          g.fillStyle = moiLance ? 'rgba(255,210,63,0.9)' : 'rgba(0,0,0,0.55)';
          rondRect(g, 200, 330, 600, 70, 35);
          g.fill();
          g.fillStyle = moiLance ? '#222' : '#fff';
          g.font = 'bold 36px system-ui';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(moiLance ? `À toi ! (${reste} s)` : `${j?.emoji || ''} ${j?.pseudo || '?'} lance… (${reste} s)`, 500, 366);
        }
        if (moiLance && b.etat === 'pret') {
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.fillRect(150, 1300, 700, 110);
          g.fillStyle = '#fff';
          g.font = 'bold 34px system-ui';
          g.fillText('↔ Glisse de côté pour viser', 500, 1335);
          g.fillText('↑ puis vers le haut pour lancer', 500, 1380);
        }
        const h = Math.min(84, 330 / p.joueurs.length);
        feuilles(g, 10, 1790 - h * p.joueurs.length, 980, p, v, (id) => o.autres().find((x) => x.id === id), o.moi, h);
      },
    };
  },
});
