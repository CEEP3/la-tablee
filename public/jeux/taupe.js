// La Tape-taupe : 12 trous, des taupes qui sortent de plus en plus vite. Pas le lapin !
import { arcade, emoji } from './arcade.js';

const COLS = 3;
const LIGNES = 4;

export const creer = arcade({
  emoji: '🐹',
  fond: '#6a994e',
  unite: 'points',
  temps: 40,
  partie(o) {
    const trous = [];
    for (let l = 0; l < LIGNES; l++) for (let c = 0; c < COLS; c++) trous.push({ x: 200 + c * 300, y: 520 + l * 300, bete: null });
    const herbes = Array.from({ length: 70 }, () => [o.hasard() * 1000, o.hasard() * 1800]);
    let prochaine = 0.6;
    let serie = 0;

    function sortir() {
      const libres = trous.filter((t) => !t.bete);
      if (!libres.length) return;
      const t = libres[Math.floor(o.hasard() * libres.length)];
      const r = o.hasard();
      const type = r < 0.12 ? 'lapin' : r < 0.2 ? 'or' : 'taupe';
      const vite = Math.max(0.45, 1.15 - o.t / 50);
      t.bete = { type, t: 0, duree: vite * (type === 'or' ? 0.7 : 1), tapee: 0 };
    }

    return {
      bas(p) {
        const t = trous.find((x) => x.bete && !x.bete.tapee && Math.abs(p.x - x.x) < 130 && p.y > x.y - 210 && p.y < x.y + 60);
        if (!t) {
          serie = 0;
          return;
        }
        const b = t.bete;
        b.tapee = 0.01;
        if (b.type === 'lapin') {
          o.ajouter(-30, t.x, t.y - 160);
          o.flash('#ff4d6d', 0.35);
          o.secousse(16);
          o.son('faux');
          o.vibrer([80, 40, 80]);
          serie = 0;
        } else {
          serie++;
          const pts = (b.type === 'or' ? 50 : 10) + (serie >= 5 ? 5 : 0);
          o.ajouter(pts, t.x, t.y - 160);
          o.son(b.type === 'or' ? 'bon' : 'pop');
          o.etincelles(t.x, t.y - 100, b.type === 'or' ? '#ffd23f' : '#fff', b.type === 'or' ? 30 : 12, 600);
          o.onde(t.x, t.y - 90, '#fff', 120);
          o.secousse(6);
          if (b.type === 'or') o.confettis(t.x, t.y - 100, 40);
          o.vibrer(15);
          if (serie === 10) o.annonce('🔨 Série de 10 !', 900);
        }
      },
      etape(dt) {
        prochaine -= dt;
        if (prochaine <= 0) {
          sortir();
          if (o.t > 15 && o.hasard() < 0.4) sortir();
          prochaine = Math.max(0.22, 0.75 - o.t / 70) * (0.6 + o.hasard() * 0.8);
        }
        for (const t of trous) {
          const b = t.bete;
          if (!b) continue;
          b.t += dt;
          if (b.tapee) b.tapee += dt;
          if ((b.tapee && b.tapee > 0.3) || b.t > b.duree + 0.3) t.bete = null;
        }
      },
      dessiner(g) {
        g.fillStyle = '#6a994e';
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = '#a7c957';
        for (const [x, y] of herbes) g.fillRect(x, y, 8, 22);
        for (const t of trous) {
          g.fillStyle = '#3d2b1f';
          g.beginPath();
          g.ellipse(t.x, t.y, 120, 42, 0, 0, Math.PI * 2);
          g.fill();
          const b = t.bete;
          if (b) {
            // monte, reste, redescend
            const k = b.tapee ? Math.max(0, 1 - b.tapee * 4) : b.t < 0.15 ? b.t / 0.15 : b.t > b.duree ? Math.max(0, 1 - (b.t - b.duree) / 0.3) : 1;
            g.save();
            g.beginPath();
            g.rect(t.x - 140, t.y - 260, 280, 260);
            g.clip();
            const e = b.type === 'lapin' ? '🐰' : '🐹';
            if (b.type === 'or') {
              g.fillStyle = 'rgba(255,210,63,0.6)';
              g.beginPath();
              g.arc(t.x, t.y - 90 * k, 95, 0, Math.PI * 2);
              g.fill();
            }
            emoji(g, b.tapee ? (b.type === 'lapin' ? '😢' : '😵') : e, t.x, t.y + 40 - 140 * k, 170);
            g.restore();
            if (b.tapee) emoji(g, '🔨', t.x + 70, t.y - 170, 110);
          }
          g.fillStyle = '#5c4033';
          g.beginPath();
          g.ellipse(t.x, t.y + 10, 125, 30, 0, 0, Math.PI);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.font = 'bold 36px system-ui';
        g.textAlign = 'center';
        g.fillText('🐹 10   ✨🐹 50   🐰 −30', 500, 1700);
      },
    };
  },
});
