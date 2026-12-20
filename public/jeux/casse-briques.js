// Le Casse-briques : raquette au doigt, briques, bonus (raquette géante, balles en plus, balle lente). 3 vies.
import { arcade, borner, rondRect } from './arcade.js';

const YR = 1580; // raquette
const RB = 16;
const COLS = 8;
const LB = 1000 / COLS;
const HB = 52;
const COULEURS = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#f15bb5'];
const BONUS = [
  { type: 'large', e: '↔️', couleur: '#3a86ff' },
  { type: 'multi', e: '✳️', couleur: '#ff006e' },
  { type: 'lent', e: '🐢', couleur: '#06d6a0' },
];

export const creer = arcade({
  emoji: '🧱',
  fond: '#10002b',
  unite: 'points',
  temps: 90,
  partie(o) {
    let niveau = 0;
    let vies = 3;
    let briques = [];
    let balles = [];
    const capsules = [];
    const raquette = { x: 500, l: 190, large: 0, lent: 0 };
    let doigt = null;
    let decalage = 0;
    let collee = true;

    function niveauSuivant() {
      briques = [];
      const motif = Math.floor(o.hasard() * 4);
      const rangs = Math.min(9, 5 + niveau);
      for (let r = 0; r < rangs; r++) {
        for (let c = 0; c < COLS; c++) {
          const garde =
            motif === 0 ||
            (motif === 1 && (r + c) % 2 === 0) ||
            (motif === 2 && Math.abs(c - 3.5) <= r * 0.7 + 0.6) ||
            (motif === 3 && (c < 3 || c > 4 || r % 2 === 0));
          if (!garde) continue;
          const solide = r === 0 && niveau > 0 ? 2 : 1;
          briques.push({ x: c * LB + 4, y: 260 + r * (HB + 6), vie: solide, couleur: COULEURS[r % COULEURS.length], pts: 10 * (rangs - r), bonus: o.hasard() < 0.13 ? BONUS[Math.floor(o.hasard() * 3)] : null });
        }
      }
      nouvelleBalle();
      o.info(`Niveau ${niveau + 1} · ${'❤️'.repeat(vies)}`);
    }
    function nouvelleBalle() {
      balles = [{ x: raquette.x, y: YR - RB - 16, vx: 0, vy: 0, r: RB }];
      collee = true;
    }
    function vitesseBase() {
      return (780 + niveau * 60 + Math.min(300, o.t * 3)) * (raquette.lent > 0 ? 0.65 : 1);
    }
    function lancer() {
      if (!collee) return;
      collee = false;
      const v = vitesseBase();
      const a = -Math.PI / 2 + (o.hasard() - 0.5) * 0.6;
      balles[0].vx = Math.cos(a) * v;
      balles[0].vy = Math.sin(a) * v;
      o.son('tir');
    }
    niveauSuivant();

    function physique(h) {
      const lr = raquette.l * (raquette.large > 0 ? 1.6 : 1);
      for (const b of balles) {
        if (collee) {
          b.x = raquette.x;
          continue;
        }
        // garder une vitesse constante
        const v = Math.hypot(b.vx, b.vy) || 1;
        const voulu = vitesseBase();
        b.vx *= voulu / v;
        b.vy *= voulu / v;
        b.x += b.vx * h;
        b.y += b.vy * h;
        if (b.x < RB) (b.x = RB), (b.vx = Math.abs(b.vx));
        if (b.x > 1000 - RB) (b.x = 1000 - RB), (b.vx = -Math.abs(b.vx));
        if (b.y < 150 + RB) (b.y = 150 + RB), (b.vy = Math.abs(b.vy));
        // raquette : l'angle dépend de l'endroit touché
        if (b.vy > 0 && b.y + RB > YR && b.y < YR + 30 && Math.abs(b.x - raquette.x) < lr / 2 + RB) {
          const k = borner((b.x - raquette.x) / (lr / 2), -1, 1);
          const a = -Math.PI / 2 + k * 1.05;
          b.vx = Math.cos(a) * voulu;
          b.vy = Math.sin(a) * voulu;
          b.y = YR - RB;
          o.son('clic');
        }
        for (const br of briques) {
          if (br.vie <= 0) continue;
          const cx = borner(b.x, br.x, br.x + LB - 8);
          const cy = borner(b.y, br.y, br.y + HB);
          const dx = b.x - cx;
          const dy = b.y - cy;
          if (dx * dx + dy * dy > RB * RB) continue;
          if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx || -b.vx) * Math.abs(b.vx);
          else b.vy = Math.sign(dy || -b.vy) * Math.abs(b.vy);
          br.vie--;
          if (br.vie <= 0) {
            o.ajouter(br.pts, br.x + LB / 2, br.y);
            o.etincelles(br.x + LB / 2, br.y + HB / 2, br.couleur, 12, 450);
            o.son('pop');
            if (br.bonus) capsules.push({ ...br.bonus, x: br.x + LB / 2, y: br.y + HB / 2 });
          } else o.son('clic');
          break;
        }
      }
      const restantes = balles.filter((b) => b.y < 1850);
      if (restantes.length < balles.length) {
        balles = restantes;
        if (!balles.length) {
          vies--;
          o.son('aie');
          o.vibrer([80, 40, 80]);
          o.flash('#ff4d6d', 0.4);
          o.secousse(20);
          if (vies <= 0) return o.fini();
          o.annonce(`Balle perdue · ${'❤️'.repeat(vies)}`, 1200);
          nouvelleBalle();
          o.info(`Niveau ${niveau + 1} · ${'❤️'.repeat(vies)}`);
        }
      }
      if (briques.every((b) => b.vie <= 0)) {
        niveau++;
        o.ajouter(500, 500, 900, `Niveau terminé ! +500`);
        o.son('fin');
        o.annonce(`Niveau ${niveau + 1} !`);
        o.pluie(120);
        niveauSuivant();
      }
    }

    return {
      bas(p) {
        doigt = p.id;
        decalage = raquette.x - p.x;
      },
      bouge(p) {
        if (p.id !== doigt) return;
        const lr = raquette.l * (raquette.large > 0 ? 1.6 : 1);
        raquette.x = borner(p.x + decalage, lr / 2, 1000 - lr / 2);
      },
      haut(p) {
        if (p.id === doigt) doigt = null;
        lancer();
      },
      etape(dt) {
        raquette.large = Math.max(0, raquette.large - dt);
        raquette.lent = Math.max(0, raquette.lent - dt);
        for (let i = 0; i < 4; i++) physique(dt / 4);
        const lr = raquette.l * (raquette.large > 0 ? 1.6 : 1);
        for (let i = capsules.length - 1; i >= 0; i--) {
          const c = capsules[i];
          c.y += 380 * dt;
          if (c.y > YR - 20 && c.y < YR + 30 && Math.abs(c.x - raquette.x) < lr / 2 + 30) {
            capsules.splice(i, 1);
            o.son('objet');
            if (c.type === 'large') raquette.large = 12;
            if (c.type === 'lent') raquette.lent = 10;
            if (c.type === 'multi' && !collee) {
              const ajout = [];
              for (const b of balles.slice(0, 3)) for (const a of [-0.5, 0.5]) ajout.push({ ...b, vx: b.vx * Math.cos(a) - b.vy * Math.sin(a), vy: b.vx * Math.sin(a) + b.vy * Math.cos(a) });
              balles.push(...ajout);
            }
            o.flotter({ large: 'Raquette géante !', lent: 'Balle lente', multi: 'Multi-balles !' }[c.type], c.x, YR - 80, c.couleur);
          } else if (c.y > 1850) capsules.splice(i, 1);
        }
      },
      dessiner(g) {
        const f = g.createLinearGradient(0, 0, 0, 1800);
        f.addColorStop(0, '#240046');
        f.addColorStop(1, '#10002b');
        g.fillStyle = f;
        g.fillRect(0, 0, 1000, 1800);
        for (const br of briques) {
          if (br.vie <= 0) continue;
          g.fillStyle = br.vie > 1 ? '#adb5bd' : br.couleur;
          rondRect(g, br.x, br.y, LB - 8, HB, 10);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.3)';
          g.fillRect(br.x + 8, br.y + 6, LB - 24, 10);
          if (br.bonus) {
            g.font = '30px system-ui';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('✦', br.x + LB / 2 - 4, br.y + HB / 2 + 2);
          }
        }
        for (const c of capsules) {
          g.fillStyle = c.couleur;
          rondRect(g, c.x - 40, c.y - 22, 80, 44, 22);
          g.fill();
          g.font = '32px system-ui';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(c.e, c.x, c.y + 2);
        }
        const lr = raquette.l * (raquette.large > 0 ? 1.6 : 1);
        g.fillStyle = o.couleur;
        rondRect(g, raquette.x - lr / 2, YR, lr, 28, 14);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.4)';
        g.fillRect(raquette.x - lr / 2 + 14, YR + 5, lr - 28, 6);
        for (const b of balles) {
          g.fillStyle = raquette.lent > 0 ? '#06d6a0' : '#fff';
          g.beginPath();
          g.arc(b.x, b.y, RB, 0, Math.PI * 2);
          g.fill();
        }
        if (collee) {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = 'bold 38px system-ui';
          g.textAlign = 'center';
          g.fillText('Glisse pour bouger, lâche pour lancer', 500, 1720);
        }
      },
    };
  },
});
