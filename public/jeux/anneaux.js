// Le Lancer d'anneaux : glisse vers le haut pour lancer un anneau sur les bouteilles.
// La vitesse du geste donne la distance, sa direction la visée ; attention au vent !
// Bouteilles du fond = plus de points ; la dorée vaut 100. Deux anneaux sur la même bouteille = doublé.
import { arcade, borner, rondRect } from './arcade.js';
import { perspective, polygone } from './perspective.js';

const RA = 46; // rayon d'un anneau
const COL = 26; // tolérance pour « encercler » le goulot
const PRESQUE = 62;
const P = perspective({ yPres: 1640, yLoin: 700, dLoin: 1000, recul: 850, ech: 1.5 });
const BOUTEILLES = [
  ...[-240, -80, 80, 240].map((u) => ({ u, d: 330, pts: 10, couleur: '#2e7d32' })),
  ...[-170, 0, 170].map((u) => ({ u, d: 580, pts: 20, couleur: '#1565c0' })),
  { u: -200, d: 830, pts: 50, couleur: '#8e24aa' },
  { u: 0, d: 860, pts: 100, couleur: '#d4a017', doree: true },
  { u: 200, d: 830, pts: 50, couleur: '#8e24aa' },
];

export const creer = arcade({
  emoji: '⭕',
  fond: '#3b1d0f',
  unite: 'points',
  partie(o) {
    const N = Math.max(1, Math.round(2 * o.facteur));
    const PAR = 8;
    let manche = 0;
    let reste = PAR;
    let vent = 0;
    let couches = []; // anneaux posés : { u, d, z, sur }
    let vol = null;
    let attente = 0;
    let doigt = null;
    let u0 = 0;
    const bouteilles = BOUTEILLES.map((b) => ({ ...b, anneaux: 0, flash: 0 }));

    function nouvelleManche() {
      reste = PAR;
      couches = [];
      for (const b of bouteilles) b.anneaux = 0;
      vent = Math.round((o.hasard() - 0.5) * 2 * (40 + manche * 30));
      info();
    }
    const info = () => o.info(`Manche ${manche + 1}/${N} · anneaux : ${reste}`);
    nouvelleManche();

    function lancer(p) {
      const v = -p.vy;
      if (v < 900) return;
      const d = borner((v - 1300) * 0.2, 60, 1050);
      const ang = borner(Math.atan2(p.vx, v), -0.45, 0.45);
      const u = u0 + Math.tan(ang) * d * 0.9 + vent * (d / 900);
      vol = { du: u0, dd: 0, u, d, t: 0, duree: 0.55 + d / 1600 };
      reste--;
      info();
      o.son('tir');
      o.vibrer(12);
    }

    function atterrir() {
      const { u, d } = vol;
      vol = null;
      let proche = null;
      let dmin = Infinity;
      for (const b of bouteilles) {
        const dist = Math.hypot(u - b.u, (d - b.d) * 0.9);
        if (dist < dmin) {
          dmin = dist;
          proche = b;
        }
      }
      const e = P(proche.u, proche.d, 160);
      if (dmin < COL) {
        proche.anneaux++;
        proche.flash = 1;
        const double = proche.anneaux > 1;
        const pts = proche.pts * (double ? 2 : 1);
        o.ajouter(pts, e.x, e.y - 40, double ? `Doublé ! +${pts}` : `+${pts}`);
        couches.push({ sur: proche, k: proche.anneaux });
        if (proche.doree) o.feuArtifice(e.x, e.y, '⭐ LA DORÉE !');
        else if (proche.pts >= 50 || double) {
          o.confettis(e.x, e.y, 60);
          o.onde(e.x, e.y, '#ffd23f', 140);
          o.son('bon');
        } else {
          o.etincelles(e.x, e.y, '#fff', 14, 450);
          o.son('pop');
        }
        o.vibrer(25);
      } else if (dmin < PRESQUE) {
        // ça tape le goulot et ça rebondit à côté
        const a = Math.atan2(d - proche.d, u - proche.u);
        couches.push({ u: proche.u + Math.cos(a) * 80, d: proche.d + Math.sin(a) * 80 });
        o.flotter('Presque !', e.x, e.y - 40, '#ffb3b3');
        o.etincelles(e.x, e.y + 20, '#fff', 8, 300);
        o.son('clic');
      } else {
        couches.push({ u: borner(u, -420, 420), d: borner(d, 20, 1000) });
        o.son('faux');
      }
      attente = 0.5;
    }

    function bouteille(g, b, t) {
      const p = P(b.u, b.d);
      const s = p.s;
      const h = 170 * s;
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.ellipse(p.x + 6 * s, p.y, 34 * s, 10 * s, 0, 0, Math.PI * 2);
      g.fill();
      const verre = g.createLinearGradient(p.x - 30 * s, 0, p.x + 30 * s, 0);
      verre.addColorStop(0, b.couleur);
      verre.addColorStop(0.35, '#ffffff');
      verre.addColorStop(0.5, b.couleur);
      verre.addColorStop(1, '#000');
      g.fillStyle = verre;
      g.beginPath();
      g.moveTo(p.x - 28 * s, p.y);
      g.lineTo(p.x - 28 * s, p.y - h * 0.55);
      g.quadraticCurveTo(p.x - 28 * s, p.y - h * 0.72, p.x - 9 * s, p.y - h * 0.8);
      g.lineTo(p.x - 9 * s, p.y - h);
      g.lineTo(p.x + 9 * s, p.y - h);
      g.lineTo(p.x + 9 * s, p.y - h * 0.8);
      g.quadraticCurveTo(p.x + 28 * s, p.y - h * 0.72, p.x + 28 * s, p.y - h * 0.55);
      g.lineTo(p.x + 28 * s, p.y);
      g.closePath();
      g.fill();
      g.fillStyle = b.doree ? '#fff3b0' : '#fdf0d5';
      g.fillRect(p.x - 28 * s, p.y - h * 0.42, 56 * s, h * 0.18);
      g.fillStyle = '#222';
      g.font = `900 ${Math.round(24 * s)}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(b.pts, p.x, p.y - h * 0.33);
      if (b.doree || b.flash > 0) {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255,220,120,${b.flash > 0 ? b.flash * 0.6 : 0.15 + 0.12 * Math.sin(t * 6)})`;
        g.beginPath();
        g.arc(p.x, p.y - h * 0.5, 80 * s, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
    }

    function anneau(g, u, d, z, inclinaison = 0.32) {
      const p = P(u, d, z);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 12 * p.s;
      g.beginPath();
      g.ellipse(p.x, p.y + 4 * p.s, RA * p.s, RA * p.s * inclinaison, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = o.couleur;
      g.lineWidth = 10 * p.s;
      g.beginPath();
      g.ellipse(p.x, p.y, RA * p.s, RA * p.s * inclinaison, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.6)';
      g.lineWidth = 3 * p.s;
      g.beginPath();
      g.ellipse(p.x, p.y - 2 * p.s, RA * p.s, RA * p.s * inclinaison, 0, Math.PI * 1.1, Math.PI * 1.7);
      g.stroke();
    }

    return {
      bas(p) {
        if (vol || attente > 0 || reste <= 0) return;
        doigt = p.id;
        u0 = borner((p.x - 500) / 1.5, -250, 250);
      },
      bouge(p) {
        if (p.id !== doigt) return;
        if (p.y > p.y0 - 40) u0 = borner((p.x - 500) / 1.5, -250, 250);
      },
      haut(p) {
        if (p.id !== doigt) return;
        doigt = null;
        lancer(p);
      },
      etape(dt) {
        for (const b of bouteilles) b.flash = Math.max(0, b.flash - dt * 1.5);
        if (vol) {
          vol.t += dt;
          if (vol.t >= vol.duree) atterrir();
        } else if (attente > 0) {
          attente -= dt;
          if (attente <= 0 && reste <= 0) {
            manche++;
            if (manche >= N) return o.fini();
            o.annonce(`Manche ${manche + 1} — le vent tourne !`, 1300);
            nouvelleManche();
          }
        }
      },
      dessiner(g) {
        const t = performance.now() / 1000;
        // Stand : auvent rayé, fond avec lots, table à carreaux
        g.fillStyle = '#2b1208';
        g.fillRect(0, 0, 1000, 1800);
        for (let i = 0; i < 10; i++) {
          g.fillStyle = i % 2 ? '#1d4ed8' : '#f8fafc';
          g.fillRect(i * 100, 0, 100, 300);
          g.beginPath();
          g.arc(i * 100 + 50, 300, 50, 0, Math.PI);
          g.fill();
        }
        g.font = '900 70px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 10;
        g.strokeStyle = '#1e1b4b';
        g.strokeText('LANCER D’ANNEAUX', 500, 395);
        g.fillStyle = '#ffd23f';
        g.fillText('LANCER D’ANNEAUX', 500, 395);
        g.font = '70px system-ui';
        ['🧸', '🎁', '🦄', '🎈', '🏆', '🐙'].forEach((l, i) => g.fillText(l, 110 + i * 156, 520 + (i % 2) * 24));
        const coins = [P(-440, 0), P(440, 0), P(440, 1060), P(-440, 1060)];
        g.fillStyle = '#b91c1c';
        polygone(g, coins);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            if ((i + j) % 2) continue;
            const u1 = -440 + i * 110;
            const d1 = j * 132.5;
            polygone(g, [P(u1, d1), P(u1 + 110, d1), P(u1 + 110, d1 + 132.5), P(u1, d1 + 132.5)]);
            g.fill();
          }
        // bord de la table
        const a = P(-440, 0);
        const b2 = P(440, 0);
        g.fillStyle = '#7f1d1d';
        g.fillRect(a.x, a.y, b2.x - a.x, 60);
        // Objets de la table, du fond vers l'avant
        const objets = [...bouteilles.map((b) => ({ d: b.d, f: () => bouteille(g, b, t) }))];
        for (const c of couches) {
          if (c.sur) objets.push({ d: c.sur.d - 1, f: () => anneau(g, c.sur.u, c.sur.d, 70 - c.k * 10, 0.3) });
          else objets.push({ d: c.d, f: () => anneau(g, c.u, c.d, 0, 0.3) });
        }
        objets.sort((x, y) => y.d - x.d).forEach((x) => x.f());
        // Anneau en vol
        if (vol) {
          const k = vol.t / vol.duree;
          const u = vol.du + (vol.u - vol.du) * k;
          const d = vol.dd + (vol.d - vol.dd) * k;
          const z = 110 + Math.sin(k * Math.PI) * (160 + vol.d * 0.35) - k * 40;
          anneau(g, u, d, z, 0.3 + 0.25 * Math.sin(t * 20));
        } else if (reste > 0 && attente <= 0) anneau(g, u0, -60, 140, 0.45);
        // Vent
        g.fillStyle = 'rgba(0,0,0,0.45)';
        rondRect(g, 330, 600, 340, 64, 20);
        g.fill();
        g.fillStyle = '#fff';
        g.font = 'bold 34px system-ui';
        const fl = vent === 0 ? '·' : vent > 0 ? '→'.repeat(Math.min(3, Math.ceil(Math.abs(vent) / 35))) : '←'.repeat(Math.min(3, Math.ceil(Math.abs(vent) / 35)));
        g.fillText(`🌬️ Vent ${fl}`, 500, 633);
        // Anneaux restants
        for (let i = 0; i < reste; i++) {
          g.strokeStyle = o.couleur;
          g.lineWidth = 8;
          g.beginPath();
          g.ellipse(70 + i * 60, 1745, 24, 12, 0, 0, Math.PI * 2);
          g.stroke();
        }
        if (!vol && reste === PAR && manche === 0) {
          g.fillStyle = `rgba(255,255,255,${0.7 + 0.3 * Math.sin(t * 5)})`;
          g.font = 'bold 38px system-ui';
          g.fillText('↑ Glisse vers le haut pour lancer', 500, 1560);
        }
      },
    };
  },
});
