// Les Fléchettes : on vise en glissant le doigt, la main tremble (de plus en plus si on attend), on relâche pour lancer.
import { arcade } from './arcade.js';

const SECTEURS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const R = 400; // rayon extérieur du double
const K = R / 170; // millimètres → unités
const CX = 500;

export function pointsFlechette(dx, dy) {
  const d = Math.hypot(dx, dy) / K;
  if (d <= 6.35) return { p: 50, nom: 'MILLE ! 50' };
  if (d <= 15.9) return { p: 25, nom: '25' };
  if (d > 170) return { p: 0, nom: 'Raté' };
  let a = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 = en haut, sens des aiguilles
  if (a < 0) a += 360;
  const n = SECTEURS[Math.floor(((a + 9) % 360) / 18)];
  if (d >= 99 && d <= 107) return { p: n * 3, nom: `TRIPLE ${n}` };
  if (d >= 162) return { p: n * 2, nom: `DOUBLE ${n}` };
  return { p: n, nom: String(n) };
}

export const creer = arcade({
  emoji: '🎯',
  fond: '#14213d',
  unite: 'points',
  partie(o) {
    const CY = 760;
    const N = Math.max(2, Math.round(4 * o.facteur));
    let volee = 0;
    let lancees = [];
    let vise = null; // { x, y, debut }
    let doigt = null;
    let vol = null; // fléchette en vol
    let attente = 0;
    const phases = [o.hasard() * 6, o.hasard() * 6];
    o.info(`Volée 1/${N} · 🎯🎯🎯`);

    function tremble(t, age) {
      const amp = 22 + Math.min(70, Math.max(0, age - 1.5) * 35);
      return {
        x: Math.sin(t * 2.3 + phases[0]) * amp + Math.sin(t * 5.1) * amp * 0.35,
        y: Math.cos(t * 1.9 + phases[1]) * amp + Math.sin(t * 4.3 + 1) * amp * 0.35,
      };
    }

    return {
      bas(p) {
        if (vol || attente > 0 || lancees.length >= 3) return;
        doigt = p.id;
        vise = { x: CX, y: CY + 260, depuisX: p.x, depuisY: p.y, debut: o.t, bx: CX, by: CY + 260 };
      },
      bouge(p) {
        if (p.id !== doigt || !vise) return;
        vise.x = vise.bx + (p.x - vise.depuisX) * 1.1;
        vise.y = vise.by + (p.y - vise.depuisY) * 1.1;
      },
      haut(p) {
        if (p.id !== doigt || !vise) return;
        doigt = null;
        const tr = tremble(o.t, o.t - vise.debut);
        const x = vise.x + tr.x + (o.hasard() - 0.5) * 10;
        const y = vise.y + tr.y + (o.hasard() - 0.5) * 10;
        vol = { x, y, t: 0, depX: 500, depY: o.H + 100 };
        vise = null;
        o.son('tir');
      },
      etape(dt) {
        if (vol) {
          vol.t += dt;
          if (vol.t >= 0.22) {
            const r = pointsFlechette(vol.x - CX, vol.y - CY);
            lancees.push({ x: vol.x, y: vol.y, p: r.p });
            o.ajouter(r.p, vol.x, vol.y - 40, r.p ? `${r.nom}` : 'Raté');
            o.etincelles(vol.x, vol.y, '#ffd23f', 12, 400);
            if (r.p >= 50) o.feuArtifice(vol.x, vol.y, '🎯 En plein dans le mille !');
            else if (r.nom.startsWith('TRIPLE')) {
              o.confettis(vol.x, vol.y, 60);
              o.onde(vol.x, vol.y, '#ff4d6d', 200);
              o.secousse(14);
              o.annonce(`🔥 ${r.nom} !`, 1200);
              o.son('bon');
            } else if (r.nom.startsWith('DOUBLE')) {
              o.confettis(vol.x, vol.y, 25, 0.7);
              o.son('bon');
            } else o.son(r.p ? 'pop' : 'faux');
            o.vibrer(15);
            vol = null;
            if (lancees.length >= 3) {
              const total = lancees.reduce((s, l) => s + l.p, 0);
              if (total === 180) {
                o.feuArtifice(500, CY, '💯 CENT QUATRE-VINGTS !!!');
                o.pluie(200);
              } else if (total >= 100) {
                o.pluie(60);
                o.annonce(`Volée à ${total} !`, 1300);
              }
              attente = 1.4;
            }
            o.info(`Volée ${volee + 1}/${N} · ${'🎯'.repeat(3 - lancees.length)}`);
          }
        }
        if (attente > 0) {
          attente -= dt;
          if (attente <= 0) {
            volee++;
            lancees = [];
            if (volee >= N) return o.fini();
            o.info(`Volée ${volee + 1}/${N} · 🎯🎯🎯`);
          }
        }
      },
      dessiner(g) {
        // Mur et cible
        g.fillStyle = '#14213d';
        g.fillRect(0, 0, 1000, o.H);
        g.fillStyle = '#0d1630';
        g.beginPath();
        g.arc(CX, CY, R + 95, 0, Math.PI * 2);
        g.fill();
        for (let i = 0; i < 20; i++) {
          const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180;
          const a1 = a0 + (18 * Math.PI) / 180;
          const pair = i % 2 === 0;
          const anneaux = [
            [170, 162, pair ? '#e63946' : '#2a9d8f'],
            [162, 107, pair ? '#111' : '#f1e3c6'],
            [107, 99, pair ? '#e63946' : '#2a9d8f'],
            [99, 15.9, pair ? '#111' : '#f1e3c6'],
          ];
          for (const [ext, int, c] of anneaux) {
            g.fillStyle = c;
            g.beginPath();
            g.arc(CX, CY, ext * K, a0, a1);
            g.arc(CX, CY, int * K, a1, a0, true);
            g.closePath();
            g.fill();
          }
          const am = a0 + (9 * Math.PI) / 180;
          g.fillStyle = '#fff';
          g.font = 'bold 42px system-ui';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(SECTEURS[i]), CX + Math.cos(am) * (R + 50), CY + Math.sin(am) * (R + 50));
        }
        g.fillStyle = '#2a9d8f';
        g.beginPath();
        g.arc(CX, CY, 15.9 * K, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e63946';
        g.beginPath();
        g.arc(CX, CY, 6.35 * K, 0, Math.PI * 2);
        g.fill();
        // Fléchettes plantées
        for (const l of lancees) {
          g.fillStyle = 'rgba(0,0,0,0.4)';
          g.beginPath();
          g.ellipse(l.x + 14, l.y + 22, 8, 4, 0.6, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ccc';
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(l.x, l.y);
          g.lineTo(l.x + 22, l.y + 36);
          g.stroke();
          g.fillStyle = o.couleur;
          g.beginPath();
          g.moveTo(l.x + 22, l.y + 36);
          g.lineTo(l.x + 44, l.y + 44);
          g.lineTo(l.x + 30, l.y + 60);
          g.fill();
        }
        // Fléchette en vol
        if (vol) {
          const k = vol.t / 0.22;
          const x = vol.depX + (vol.x - vol.depX) * k;
          const y = vol.depY + (vol.y - vol.depY) * k;
          const t = 3 - 2 * k;
          g.fillStyle = o.couleur;
          g.beginPath();
          g.arc(x, y, 14 * t, 0, Math.PI * 2);
          g.fill();
        }
        // Viseur qui tremble
        if (vise) {
          const tr = tremble(o.t, o.t - vise.debut);
          const x = vise.x + tr.x;
          const y = vise.y + tr.y;
          g.strokeStyle = '#ffd23f';
          g.lineWidth = 5;
          g.beginPath();
          g.arc(x, y, 28, 0, Math.PI * 2);
          g.moveTo(x - 46, y);
          g.lineTo(x + 46, y);
          g.moveTo(x, y - 46);
          g.lineTo(x, y + 46);
          g.stroke();
        } else if (!vol && lancees.length < 3) {
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.font = 'bold 40px system-ui';
          g.textAlign = 'center';
          g.fillText('Pose le doigt, vise, relâche', 500, 1440);
        }
        // Fléchettes restantes
        for (let i = 0; i < 3 - lancees.length - (vol ? 1 : 0); i++) {
          const x = 380 + i * 120;
          g.strokeStyle = '#ccc';
          g.lineWidth = 8;
          g.beginPath();
          g.moveTo(x, 1700);
          g.lineTo(x, 1580);
          g.stroke();
          g.fillStyle = o.couleur;
          g.beginPath();
          g.moveTo(x, 1660);
          g.lineTo(x - 22, 1720);
          g.lineTo(x + 22, 1720);
          g.fill();
        }
      },
    };
  },
});
