// Le Curling : on lance la pierre en glissant vers le haut, puis on frotte l'écran pour balayer
// (elle glisse plus loin et tourne moins). À la fin, chaque pierre dans la maison compte.
import { arcade, borner, chocDisques, emoji } from './arcade.js';

const X1 = 200;
const X2 = 800;
const MX = 500; // centre de la maison
const MY = 380;
const ANNEAUX = [
  [20, 100],
  [60, 50],
  [120, 25],
  [180, 10],
];
const RP = 34;
const DEPART = { x: 500, y: 1600 };

export function pointsPierre(x, y) {
  const d = Math.hypot(x - MX, y - MY) - RP * 0.5;
  for (const [r, p] of ANNEAUX) if (d <= r) return p;
  return 0;
}

export const creer = arcade({
  emoji: '🥌',
  fond: '#cfe8f7',
  unite: 'points',
  partie(o) {
    const N = Math.max(4, Math.round(6 * o.facteur));
    let reste = N;
    const pierres = [];
    let courante = null;
    let doigt = null;
    let balai = 0;
    let pret = true;
    o.info(`Pierres : ${reste}`);

    const total = () => pierres.reduce((s, p) => s + pointsPierre(p.x, p.y), 0);

    function nouvelle() {
      if (reste <= 0) return o.fini();
      courante = { x: DEPART.x, y: DEPART.y, vx: 0, vy: 0, r: RP, m: 1, curl: 0, lancee: false };
      pierres.push(courante);
      pret = true;
    }
    nouvelle();

    return {
      bas(p) {
        if (pret && Math.hypot(p.x - courante.x, p.y - courante.y) < 180) doigt = p.id;
      },
      bouge(p) {
        if (pret && p.id === doigt) {
          courante.x = borner(p.x, X1 + RP, X2 - RP);
          courante.y = borner(p.y, 1380, 1680);
        } else if (!pret && Math.hypot(p.vx, p.vy) > 450) balai = 0.25;
      },
      haut(p) {
        if (!pret || p.id !== doigt) return;
        doigt = null;
        if (p.vy > -250) return;
        const v = borner(-p.vy * 0.38, 150, 1100);
        const ang = borner(Math.atan2(p.vx, -p.vy), -0.12, 0.12);
        courante.vx = v * Math.sin(ang);
        courante.vy = -v * Math.cos(ang);
        const c = p.chemin;
        const m = c[Math.floor(c.length / 2)] || c[0];
        courante.curl = (p.x - m.x) * (c[0].x - m.x) <= 0 && Math.abs(p.x - m.x) > 4 ? Math.sign(p.x - m.x) : 1;
        courante.lancee = true;
        pret = false;
        reste--;
        o.info(`Pierres : ${reste}`);
        o.son('tir');
      },
      etape(dt) {
        balai = Math.max(0, balai - dt);
        if (pret) return;
        const pas = 4;
        const h = dt / pas;
        for (let s = 0; s < pas; s++) {
          for (const p of pierres) {
            if (!p.lancee) continue;
            const v = Math.hypot(p.vx, p.vy);
            if (v > 0) {
              const balaye = p === courante && balai > 0;
              const decel = balaye ? 55 : 110;
              const nv = Math.max(0, v - decel * h);
              p.vx *= nv / v;
              p.vy *= nv / v;
              // la pierre « tourne » d'autant plus qu'elle ralentit
              if (p === courante && nv > 20) p.vx += p.curl * (balaye ? 8 : 26) * (1 - nv / 1100) * h;
              if (nv < 3) p.vx = p.vy = 0;
            }
            p.x += p.vx * h;
            p.y += p.vy * h;
          }
          for (let i = 0; i < pierres.length; i++) for (let j = i + 1; j < pierres.length; j++) if (chocDisques(pierres[i], pierres[j], 0.85)) o.son('clic');
        }
        // pierres sorties de la piste
        for (let i = pierres.length - 1; i >= 0; i--) {
          const p = pierres[i];
          if (p.x < X1 - 10 || p.x > X2 + 10 || p.y < 110) {
            pierres.splice(i, 1);
            if (p === courante) o.flotter('Sortie !', 500, 300, '#ff5a5f');
          }
        }
        const immobile = pierres.every((p) => p.vx === 0 && p.vy === 0);
        if (immobile) {
          const s = total();
          if (s > o.score) o.son('bon');
          o.fixer(s);
          if (courante && pierres.includes(courante)) {
            const pts = pointsPierre(courante.x, courante.y);
            if (pts) {
              o.flotter(`+${pts}`, courante.x, courante.y - 60, '#e63946');
              o.confettis(courante.x, courante.y, pts / 2);
            }
            if (pts === 100) o.feuArtifice(courante.x, courante.y, '🎯 En plein cœur !');
          }
          courante = null;
          nouvelle();
        }
      },
      dessiner(g) {
        g.fillStyle = '#9fc5e8';
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = '#f4fbff';
        g.fillRect(X1, 100, X2 - X1, 1700);
        const couleurs = ['#fff', '#e63946', '#fff', '#3a86ff'];
        [180, 120, 60, 20].forEach((r, i) => {
          g.fillStyle = couleurs[3 - i];
          g.beginPath();
          g.arc(MX, MY, r, 0, Math.PI * 2);
          g.fill();
        });
        g.strokeStyle = 'rgba(30,60,120,0.4)';
        g.lineWidth = 4;
        for (const y of [MY, 700, 1360]) {
          g.beginPath();
          g.moveTo(X1, y);
          g.lineTo(X2, y);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(MX, 100);
        g.lineTo(MX, 1800);
        g.stroke();
        for (const p of pierres) {
          g.fillStyle = 'rgba(0,0,0,0.2)';
          g.beginPath();
          g.arc(p.x + 4, p.y + 6, RP, 0, Math.PI * 2);
          g.fill();
          const d = g.createRadialGradient(p.x - 10, p.y - 10, 3, p.x, p.y, RP);
          d.addColorStop(0, '#ddd');
          d.addColorStop(1, '#6c757d');
          g.fillStyle = d;
          g.beginPath();
          g.arc(p.x, p.y, RP, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = o.couleur;
          g.fillRect(p.x - 18, p.y - 6, 36, 12);
        }
        if (courante && !pret && balai > 0) emoji(g, '🧹', courante.x + (Math.sin(o.t * 30) * 30), courante.y - 90, 80);
        g.fillStyle = 'rgba(20,40,80,0.75)';
        g.font = 'bold 36px system-ui';
        g.textAlign = 'center';
        if (pret) g.fillText('↑ Glisse la pierre vers la maison', 500, 1740);
        else g.fillText('Frotte l’écran pour balayer ! 🧹', 500, 1740);
      },
    };
  },
});
