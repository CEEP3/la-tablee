// La Pêche aux canards : les canards font le tour du bassin ; on guide l'hameçon avec le doigt
// (il traîne un peu et se balance) et on lâche pour le plonger sur l'anneau d'un canard.
// Sous chaque canard, un nombre caché… et parfois une vieille chaussure !
import { arcade, rondRect } from './arcade.js';

const CX = 500;
const HAUT = 820; // centre de l'arrondi du haut
const BAS = 1300; // centre de l'arrondi du bas
const RAY = 255; // rayon du bassin (milieu du canal)
const DROIT = BAS - HAUT;
const TOUR = 2 * DROIT + 2 * Math.PI * RAY;
const PRISE = 46; // tolérance autour de l'anneau

// Position sur le canal (s de 0 à TOUR) : droite qui monte, arrondi du haut, gauche qui descend, arrondi du bas.
function chemin(s) {
  s = ((s % TOUR) + TOUR) % TOUR;
  if (s < DROIT) return { x: CX + RAY, y: BAS - s, sens: -1 };
  s -= DROIT;
  if (s < Math.PI * RAY) {
    const a = s / RAY;
    return { x: CX + RAY * Math.cos(a), y: HAUT - RAY * Math.sin(a), sens: -1 };
  }
  s -= Math.PI * RAY;
  if (s < DROIT) return { x: CX - RAY, y: HAUT + s, sens: 1 };
  s -= DROIT;
  const a = Math.PI + s / RAY;
  return { x: CX + RAY * Math.cos(a), y: BAS - RAY * Math.sin(a), sens: 1 };
}

export const creer = arcade({
  emoji: '🦆',
  fond: '#0d3b2e',
  unite: 'points',
  temps: 50,
  partie(o) {
    const tirer = () => {
      const r = o.hasard();
      if (r < 0.06) return { v: -20, dore: false };
      if (r < 0.12) return { v: 100, dore: true };
      if (r < 0.3) return { v: 50, dore: false };
      if (r < 0.58) return { v: 20, dore: false };
      return { v: 10, dore: false };
    };
    const canards = Array.from({ length: 14 }, (_, i) => ({ s: (i / 14) * TOUR, ...tirer(), pris: 0, absent: 0, phase: o.hasard() * 6 }));
    const hame = { x: 500, y: 1050, vx: 0, vy: 0, cx: 500, cy: 1050, plonge: 0, prise: null };
    let doigt = null;
    let vitesse = 110;
    let attrapes = 0;
    o.info('Lâche le doigt pour plonger l’hameçon');

    // L'anneau est sur la tête du canard (côté vers lequel il nage)
    function anneau(c) {
      const p = chemin(c.s);
      const bob = Math.sin(o.t * 3 + c.phase) * 4;
      return { x: p.x + 22 * p.sens, y: p.y - 52 + bob, p, bob };
    }

    function plonger() {
      if (hame.plonge > 0 || hame.prise) return;
      hame.plonge = 0.32;
      o.son('tic');
    }

    function attraper() {
      let meilleur = null;
      let dmin = PRISE;
      for (const c of canards) {
        if (c.pris || c.absent > 0) continue;
        const a = anneau(c);
        const d = Math.hypot(a.x - hame.x, a.y - hame.y);
        if (d < dmin) {
          dmin = d;
          meilleur = c;
        }
      }
      if (!meilleur) {
        o.onde(hame.x, hame.y + 20, '#bfefff', 70);
        o.etincelles(hame.x, hame.y + 20, '#bfefff', 10, 300);
        o.son('faux');
        return;
      }
      const c = meilleur;
      c.pris = 1.4;
      hame.prise = c;
      attrapes++;
      o.ajouter(c.v, hame.x, hame.y - 120, c.v > 0 ? `+${c.v}` : '👢 −20');
      if (c.v === 100) o.feuArtifice(hame.x, hame.y - 60, '🦆✨ CANARD D’OR !');
      else if (c.v === 50) {
        o.confettis(hame.x, hame.y - 60, 60);
        o.son('bon');
      } else if (c.v < 0) {
        o.flash('#ff2020', 0.3);
        o.secousse(10);
        o.son('aie');
      } else o.son('pop');
      o.vibrer(c.v > 0 ? 25 : [40, 40, 40]);
      // Le bassin accélère un peu au fil des prises
      vitesse = Math.min(220, 110 + attrapes * 6);
      o.info(`${attrapes} canard${attrapes > 1 ? 's' : ''} pêché${attrapes > 1 ? 's' : ''}`);
    }

    function canard(g, x, y, sens, dore, t) {
      g.save();
      g.translate(x, y);
      g.scale(sens, 1);
      // reflet dans l'eau
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(0, 22, 52, 12, 0, 0, Math.PI * 2);
      g.fill();
      const corps = g.createLinearGradient(0, -40, 0, 24);
      corps.addColorStop(0, dore ? '#fff3b0' : '#fff176');
      corps.addColorStop(1, dore ? '#d4a017' : '#f9a825');
      g.fillStyle = corps;
      g.beginPath();
      g.ellipse(-4, 2, 48, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(-44, -6);
      g.lineTo(-62, -22);
      g.lineTo(-40, 8);
      g.fill();
      g.beginPath();
      g.arc(26, -26, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = dore ? '#b8860b' : '#f57f17';
      g.beginPath();
      g.ellipse(-8, 0, 22, 11, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ff7b00';
      g.beginPath();
      g.moveTo(44, -26);
      g.quadraticCurveTo(62, -22, 46, -16);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(32, -31, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(33, -32, 1.4, 0, Math.PI * 2);
      g.fill();
      // anneau sur la tête
      g.strokeStyle = '#d0d4de';
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(22, -52, 11, 7, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
      if (dore) {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255,220,120,${0.25 + 0.2 * Math.sin(t * 8)})`;
        g.beginPath();
        g.arc(x, y - 10, 70, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
    }

    return {
      bas(p) {
        doigt = p.id;
        hame.cx = p.x;
        hame.cy = p.y - 90;
      },
      bouge(p) {
        if (p.id !== doigt) return;
        hame.cx = p.x;
        hame.cy = p.y - 90; // l'hameçon un peu au-dessus du doigt, pour bien le voir
      },
      haut(p) {
        if (p.id !== doigt) return;
        doigt = null;
        plonger();
      },
      etape(dt) {
        for (const c of canards) {
          c.s += (c.dore ? 1.5 : 1) * vitesse * dt;
          if (c.pris > 0) {
            c.pris -= dt;
            if (c.pris <= 0) {
              c.pris = 0;
              c.absent = 1.5;
              if (hame.prise === c) hame.prise = null;
              Object.assign(c, tirer());
            }
          } else if (c.absent > 0) c.absent -= dt;
        }
        // L'hameçon suit le doigt comme au bout d'un fil : il traîne et se balance
        const k = 38;
        const amorti = 5;
        hame.vx += ((hame.cx + Math.sin(o.t * 2.6) * 14 - hame.x) * k - hame.vx * amorti) * dt;
        hame.vy += ((hame.cy - hame.y) * k - hame.vy * amorti) * dt;
        hame.x += hame.vx * dt;
        hame.y += hame.vy * dt;
        if (hame.plonge > 0) {
          hame.plonge -= dt;
          if (hame.plonge <= 0) attraper();
        }
      },
      dessiner(g) {
        const t = performance.now() / 1000;
        // Stand de fête foraine : rayures et guirlande
        for (let i = 0; i < 10; i++) {
          g.fillStyle = i % 2 ? '#c1121f' : '#fdf0d5';
          g.fillRect(i * 100, 0, 100, 330);
        }
        g.fillStyle = '#7a0d16';
        for (let i = 0; i < 10; i++) {
          g.beginPath();
          g.arc(i * 100 + 50, 330, 50, 0, Math.PI);
          g.fill();
        }
        for (let i = 0; i < 14; i++) {
          const x = 30 + i * 72;
          const y = 400 + Math.sin(i * 0.9) * 6;
          const on = Math.floor(t * 4 + i) % 3 === 0;
          g.fillStyle = on ? '#fff6b0' : ['#ff4d8d', '#3ad1e6', '#ffd23f', '#7bf1a8'][i % 4];
          g.beginPath();
          g.arc(x, y, on ? 13 : 10, 0, Math.PI * 2);
          g.fill();
        }
        g.font = '900 64px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 10;
        g.strokeStyle = '#7a0d16';
        g.strokeText('PÊCHE AUX CANARDS', 500, 470);
        g.fillStyle = '#ffd23f';
        g.fillText('PÊCHE AUX CANARDS', 500, 470);
        // Bassin : rebord, eau qui ondule, îlot aux lots
        const trace = () => {
          g.beginPath();
          g.moveTo(CX + RAY, BAS);
          g.lineTo(CX + RAY, HAUT);
          g.arc(CX, HAUT, RAY, 0, Math.PI, true);
          g.lineTo(CX - RAY, BAS);
          g.arc(CX, BAS, RAY, Math.PI, 0, true);
        };
        g.lineJoin = 'round';
        trace();
        g.strokeStyle = '#e9edf5';
        g.lineWidth = 210;
        g.stroke();
        g.strokeStyle = '#1565c0';
        g.lineWidth = 180;
        g.stroke();
        g.strokeStyle = '#42a5f5';
        g.lineWidth = 150;
        g.stroke();
        // petites vagues qui suivent le courant
        g.setLineDash([26, 54]);
        g.lineDashOffset = -t * vitesse;
        trace();
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 6;
        for (const dec of [-45, 0, 45]) {
          g.save();
          g.translate(0, 0);
          g.lineDashOffset = -t * vitesse + dec * 1.7;
          g.beginPath();
          g.moveTo(CX + RAY + dec, BAS);
          g.lineTo(CX + RAY + dec, HAUT);
          g.arc(CX, HAUT, RAY + dec, 0, Math.PI, true);
          g.lineTo(CX - RAY - dec, BAS);
          g.arc(CX, BAS, RAY + dec, Math.PI, 0, true);
          g.stroke();
          g.restore();
        }
        g.setLineDash([]);
        // îlot central
        g.fillStyle = '#2e7d32';
        rondRect(g, CX - RAY + 95, HAUT - 60, 2 * RAY - 190, DROIT + 120, 60);
        g.fill();
        g.font = '64px system-ui';
        const lots = ['🧸', '🎁', '🎈', '🏆', '🍭', '🦄'];
        lots.forEach((l, i) => g.fillText(l, CX + (i % 2 ? 50 : -50), HAUT + 10 + Math.floor(i / 2) * 170));
        // Canards (ceux du fond d'abord)
        const vus = canards.filter((c) => !c.absent || c.absent <= 0).map((c) => ({ c, a: anneau(c) }));
        vus.sort((a, b) => a.a.p.y - b.a.p.y);
        for (const { c, a } of vus) {
          if (c.pris > 0) continue;
          canard(g, a.p.x, a.p.y + a.bob, a.p.sens, c.dore, t);
        }
        // Le fil et l'hameçon
        const plongee = hame.plonge > 0 ? 1 - hame.plonge / 0.32 : 0;
        const hy = hame.y + Math.sin(plongee * Math.PI) * 30;
        g.strokeStyle = '#6d4c41';
        g.lineWidth = 14;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-20, 620);
        g.lineTo(hame.x, Math.min(hy - 300, 560));
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(hame.x, Math.min(hy - 300, 560));
        g.lineTo(hame.x, hy);
        g.stroke();
        // canard pêché qui monte au bout du fil, avec son nombre
        if (hame.prise) {
          const c = hame.prise;
          const mont = Math.min(1, (1.4 - c.pris) / 0.4);
          const y = hy + 52 - mont * 80;
          canard(g, hame.x - 22, y, 1, c.dore, t);
          g.fillStyle = c.v < 0 ? '#5d4037' : '#fff';
          rondRect(g, hame.x - 60, y + 40, 120, 56, 12);
          g.fill();
          g.fillStyle = c.v < 0 ? '#fff' : c.v >= 50 ? '#e63946' : '#222';
          g.font = '900 36px system-ui';
          g.fillText(c.v < 0 ? '👢' : String(c.v), hame.x, y + 69);
        }
        g.strokeStyle = '#cfd8dc';
        g.lineWidth = 6;
        g.beginPath();
        g.arc(hame.x, hy + 12, 14, 0, Math.PI * 1.3);
        g.stroke();
        if (doigt !== null) {
          g.strokeStyle = 'rgba(255,255,255,0.5)';
          g.lineWidth = 3;
          g.setLineDash([8, 8]);
          g.beginPath();
          g.arc(hame.x, hy, PRISE, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
        }
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.font = 'bold 34px system-ui';
        g.fillText('Guide l’hameçon, lâche pour pêcher', 500, 1680);
        g.font = '26px system-ui';
        g.fillText('Vise l’anneau sur la tête des canards', 500, 1725);
      },
    };
  },
});
