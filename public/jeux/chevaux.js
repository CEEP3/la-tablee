// La Course de chevaux : fais rouler la bille dans les trous (1, 2 ou 3) pour faire avancer ton cheval.
// Tous les chevaux de la tablée courent sur la même piste, en direct ; le premier arrivé gagne un bonus de temps.
import { arcade, borner } from './arcade.js';
import { perspective, polygone, sphere } from './perspective.js';

const RB = 22;
const LARGE = 300;
const MUR = 760;
const TROUS = [
  ...[-240, -120, 0, 120, 240].map((u) => ({ u, d: 230, r: 36, v: 1, couleur: '#ffd23f' })),
  ...[-180, 0, 180].map((u) => ({ u, d: 450, r: 32, v: 2, couleur: '#3ad1e6' })),
  ...[-100, 100].map((u) => ({ u, d: 640, r: 28, v: 3, couleur: '#ff4d8d' })),
];
const P = perspective({ yPres: 1650, yLoin: 960, dLoin: MUR, recul: 520, ech: 1.35 });
const TEMPS = 90;
const arrivee = (facteur) => Math.max(10, Math.round(24 * facteur));
const affiches = new Map(); // positions affichées (glissent en douceur)

// Un cheval de profil (vers la droite), aux couleurs du joueur, avec son emoji en jockey.
export function cheval(g, x, y, t, couleur, emoji, galop = 1) {
  const k = t / 50;
  const pas = Math.sin(galop * 14 + x * 0.05);
  g.save();
  g.translate(x, y + Math.abs(pas) * -3 * k);
  g.scale(k, k);
  g.strokeStyle = '#3b2412';
  g.lineWidth = 6;
  g.lineCap = 'round';
  for (const [dx, ph] of [[-22, 0], [-14, 1.5], [18, 0.8], [26, 2.3]]) {
    const a = Math.sin(galop * 14 + ph) * 0.6;
    g.beginPath();
    g.moveTo(dx, 8);
    g.lineTo(dx + Math.sin(a) * 22, 8 + Math.cos(a) * 22);
    g.stroke();
  }
  const corps = g.createLinearGradient(0, -20, 0, 20);
  corps.addColorStop(0, '#a0522d');
  corps.addColorStop(1, '#5c2e12');
  g.fillStyle = corps;
  g.beginPath();
  g.ellipse(0, 0, 36, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(22, -8);
  g.lineTo(40, -34);
  g.lineTo(52, -30);
  g.lineTo(36, 0);
  g.fill();
  g.beginPath();
  g.ellipse(52, -30, 14, 8, 0.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2b1608';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-34, -4);
  g.quadraticCurveTo(-52, 0 + pas * 6, -50, 18);
  g.stroke();
  g.beginPath();
  g.moveTo(40, -36);
  g.lineTo(28, -26);
  g.stroke();
  // tapis de selle à la couleur du joueur
  g.fillStyle = couleur;
  g.fillRect(-14, -16, 26, 20);
  g.restore();
  g.font = `${Math.round(t * 0.7)}px system-ui`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(emoji, x - t * 0.05, y - t * 0.55);
}

// La piste avec tous les chevaux (téléphone et grand écran).
function piste(g, x0, y0, l, h, lignes, fin, dt, enDirect) {
  const n = Math.max(1, lignes.length);
  const herbe = g.createLinearGradient(0, y0, 0, y0 + h);
  herbe.addColorStop(0, '#2f8f3a');
  herbe.addColorStop(1, '#1d6b28');
  g.fillStyle = herbe;
  g.fillRect(x0, y0, l, h);
  const couloir = h / n;
  const depart = x0 + l * 0.08;
  const but = x0 + l * 0.9;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? 'rgba(194,140,80,0.9)' : 'rgba(210,155,95,0.9)';
    g.fillRect(x0, y0 + i * couloir, l, couloir);
  }
  g.fillStyle = '#fff';
  g.fillRect(depart, y0, 4, h);
  for (let j = 0; j < h / 14; j++) {
    g.fillStyle = j % 2 ? '#111' : '#fff';
    g.fillRect(but, y0 + j * 14, 14, 14);
    g.fillStyle = j % 2 ? '#fff' : '#111';
    g.fillRect(but + 14, y0 + j * 14, 14, 14);
  }
  const taille = Math.min(60, couloir * 0.75);
  lignes.forEach((j, i) => {
    const vise = j.fini ? fin : Math.min(fin, Math.floor(j.s / 10));
    const avant = affiches.get(j.id) ?? vise;
    const maintenant = avant + (vise - avant) * Math.min(1, dt * 3);
    affiches.set(j.id, maintenant);
    const x = depart + ((but - depart - taille) * maintenant) / fin + taille * 0.4;
    const y = y0 + (i + 0.62) * couloir;
    if (j.moi) {
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x0, y0 + i * couloir, l, couloir);
    }
    cheval(g, x, y, taille, j.couleur, j.emoji, enDirect && vise > avant + 0.05 ? performance.now() / 1000 : 0);
    if (couloir > 34) {
      g.fillStyle = '#fff';
      g.font = `bold ${Math.round(Math.min(26, couloir * 0.35))}px system-ui`;
      g.textAlign = 'left';
      g.fillText(j.pseudo, x0 + 8, y0 + (i + 0.3) * couloir);
    }
  });
}

export const creer = arcade({
  emoji: '🏇',
  fond: '#123d1c',
  unite: 'points',
  temps: TEMPS,
  // Grand écran : la piste en grand, avec tous les chevaux.
  ecran(g, l, h, lignes, dt, v) {
    piste(g, 0, 0, l, h, lignes, arrivee(v.facteur || 1), dt, true);
  },
  partie(o) {
    const FIN = arrivee(o.facteur);
    let pos = 0;
    const b = { u: 0, d: -40, vu: 0, vd: 0, etat: 'pret', t: 0, trou: null };
    let doigt = null;
    let fini = false;
    o.info(`Arrivée en ${FIN} cases`);

    function avancer(v, trou) {
      pos = Math.min(FIN, pos + v);
      o.fixer(pos * 10);
      const e = P(trou.u, trou.d);
      o.flotter(`+${v} 🐎`, e.x, e.y - 60, trou.couleur);
      if (v === 3) {
        o.confettis(e.x, e.y, 40);
        o.son('bon');
      } else o.son('pop');
      o.etincelles(e.x, e.y, trou.couleur, 12, 400);
      o.vibrer(v * 12);
      if (pos >= FIN && !fini) {
        fini = true;
        const bonus = Math.max(0, Math.round((TEMPS * o.facteur - o.t) * 5));
        o.ajouter(bonus, 500, 500, `Arrivé ! +${bonus}`);
        o.feuArtifice(500, 450, '🏁 ARRIVÉ !');
        setTimeout(() => o.fini(), 900);
      }
    }

    return {
      bas(p) {
        if (b.etat === 'pret') doigt = p.id;
      },
      bouge(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        b.u = borner((p.x - 500) / 1.35, -LARGE + RB, LARGE - RB);
      },
      haut(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        doigt = null;
        if (p.vy > -350 || fini) return;
        const v = borner(-p.vy * 0.22, 250, 1400);
        const ang = borner(Math.atan2(p.vx, -p.vy), -0.35, 0.35);
        b.vd = v * Math.cos(ang);
        b.vu = v * Math.sin(ang) * 0.6;
        b.d = 0;
        b.etat = 'roule';
        o.son('tir');
      },
      etape(dt) {
        if (b.etat === 'roule') {
          const pas = 3;
          for (let i = 0; i < pas && b.etat === 'roule'; i++) {
            const h = dt / pas;
            b.vd -= 700 * h;
            b.d += b.vd * h;
            b.u += b.vu * h;
            if (Math.abs(b.u) > LARGE - RB) {
              b.u = Math.sign(b.u) * (LARGE - RB);
              b.vu *= -0.6;
            }
            if (b.d > MUR - RB) {
              b.d = MUR - RB;
              b.vd = -Math.abs(b.vd) * 0.45;
              o.son('clic');
            }
            for (const t of TROUS) {
              const dist = Math.hypot(b.u - t.u, b.d - t.d);
              if (dist < t.r && Math.abs(b.vd) < 380) {
                b.etat = 'tombe';
                b.trou = t;
                b.t = 0;
                avancer(t.v, t);
                break;
              }
            }
            if (b.d < -10) {
              b.etat = 'retour';
              b.t = 0;
              o.son('faux');
            }
          }
        } else if (b.etat === 'tombe' || b.etat === 'retour') {
          b.t += dt;
          if (b.t > (b.etat === 'tombe' ? 0.35 : 0.2)) Object.assign(b, { u: b.etat === 'tombe' ? 0 : b.u, d: -40, vd: 0, vu: 0, etat: 'pret', trou: null });
        }
      },
      dessiner(g, dt = 1 / 60) {
        const t = performance.now() / 1000;
        g.fillStyle = '#0f2f17';
        g.fillRect(0, 0, 1000, 1800);
        // La course (tous les joueurs)
        const lignes = o.autres();
        piste(g, 0, 300, 1000, 520, lignes, FIN, dt, true);
        g.fillStyle = '#5c2e12';
        g.fillRect(0, 820, 1000, 30);
        // Le plateau incliné aux trous
        const bord = [P(-LARGE - 30, -60), P(LARGE + 30, -60), P(LARGE + 30, MUR + 30), P(-LARGE - 30, MUR + 30)];
        g.fillStyle = '#6d3b17';
        polygone(g, bord);
        g.fill();
        const plat = [P(-LARGE, -60), P(LARGE, -60), P(LARGE, MUR), P(-LARGE, MUR)];
        const f = g.createLinearGradient(0, plat[0].y, 0, plat[2].y);
        f.addColorStop(0, '#1e88e5');
        f.addColorStop(1, '#0d47a1');
        g.fillStyle = f;
        polygone(g, plat);
        g.fill();
        for (const tr of TROUS) {
          const pts = [];
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            pts.push(P(tr.u + Math.cos(a) * (tr.r + 8), tr.d + Math.sin(a) * (tr.r + 8)));
          }
          const lum = b.trou === tr && Math.sin(t * 30) > 0;
          g.fillStyle = lum ? '#fff' : tr.couleur;
          polygone(g, pts);
          g.fill();
          const pts2 = pts.map((p, i) => {
            const a = (i / 24) * Math.PI * 2;
            return P(tr.u + Math.cos(a) * tr.r * 0.8, tr.d + Math.sin(a) * tr.r * 0.8);
          });
          g.fillStyle = '#050a14';
          polygone(g, pts2);
          g.fill();
          const e = P(tr.u, tr.d - tr.r - 16);
          g.fillStyle = tr.couleur;
          g.font = `900 ${Math.round(30 * e.s)}px system-ui`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(tr.v, e.x, e.y);
        }
        if (b.etat !== 'tombe' || b.t < 0.2) {
          const e = P(b.u, b.d, RB);
          sphere(g, e.x, e.y, RB * e.s * (b.etat === 'tombe' ? 1 - b.t / 0.2 : 1), '#f5f5f5');
        }
        g.fillStyle = '#fff';
        g.font = 'bold 38px system-ui';
        g.textAlign = 'center';
        g.fillText(`🐎 ${pos} / ${FIN}`, 500, 900);
        if (b.etat === 'pret' && !fini) {
          g.fillStyle = `rgba(255,255,255,${0.7 + 0.3 * Math.sin(t * 5)})`;
          g.font = 'bold 34px system-ui';
          g.fillText('↑ Glisse pour rouler la bille dans un trou', 500, 1745);
        }
      },
    };
  },
});
