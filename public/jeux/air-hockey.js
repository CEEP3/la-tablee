// L'Air hockey : un match contre le robot. Le poussoir suit le doigt dans la moitié basse.
import { arcade, borner, chocDisques } from './arcade.js';

const X1 = 60;
const X2 = 940;
const Y1 = 200;
const Y2 = 1700;
const MI = (Y1 + Y2) / 2;
const BUT = 170; // demi-largeur du but
const RP = 38; // palet
const RM = 62; // poussoir

export const creer = arcade({
  emoji: '🏒',
  fond: '#0d3b66',
  unite: 'points',
  temps: 60,
  partie(o) {
    const palet = { x: 500, y: MI, vx: 0, vy: 0, r: RP, m: 1 };
    const moi = { x: 500, y: Y2 - 200, vx: 0, vy: 0, r: RM, m: 1000, cx: 500, cy: Y2 - 200 };
    const robot = { x: 500, y: Y1 + 170, vx: 0, vy: 0, r: RM, m: 1000 };
    let pour = 0;
    let contre = 0;
    let pause = 0;
    let doigt = null;
    let engage = 1; // qui engage : 1 = moi
    o.info('Toi 0 – 0 Robot');

    function engagement() {
      Object.assign(palet, { x: 500, y: engage > 0 ? MI + 200 : MI - 200, vx: 0, vy: 0 });
    }
    engagement();

    function but(pourMoi) {
      if (pourMoi) {
        pour++;
        o.ajouter(100, 500, Y1 + 120);
        o.annonce('🏒 BUT !', 1000);
        o.confettis(500, Y1 + 60, 80, 1);
        o.flash('#ffd23f', 0.3);
        o.son('bon');
        engage = -1;
      } else {
        contre++;
        o.ajouter(-50, 500, Y2 - 120);
        o.annonce('Le robot marque…', 1000);
        o.flash('#ff4d6d', 0.35);
        o.secousse(20);
        o.son('aie');
        engage = 1;
      }
      o.vibrer([50, 30, 50]);
      o.info(`Toi ${pour} – ${contre} Robot`);
      pause = 1;
      palet.vx = palet.vy = 0;
      palet.x = -500;
    }

    function physique(h) {
      // mon poussoir rattrape le doigt (vitesse bornée)
      const dx = moi.cx - moi.x;
      const dy = moi.cy - moi.y;
      const vmax = 3200;
      moi.vx = borner(dx / h, -vmax, vmax) * 0.5;
      moi.vy = borner(dy / h, -vmax, vmax) * 0.5;
      moi.x += moi.vx * h;
      moi.y += moi.vy * h;
      // le robot : il défend, puis attaque quand le palet est chez lui ; il progresse avec le temps
      const force = 0.55 + Math.min(0.45, o.t / 120 + pour * 0.04);
      let tx = palet.x;
      let ty = Y1 + 150;
      if (palet.y < MI && palet.x > 0) {
        ty = palet.y - (palet.vy > 0 ? 0 : 40);
        tx = palet.x + (palet.x - 500) * 0.15;
      } else tx = 500 + (palet.x - 500) * 0.5;
      const rv = 900 + force * 1300;
      const rdx = tx - robot.x;
      const rdy = ty - robot.y;
      const rd = Math.hypot(rdx, rdy) || 1;
      robot.vx = (rdx / rd) * Math.min(rv, rd / h);
      robot.vy = (rdy / rd) * Math.min(rv, rd / h);
      robot.x = borner(robot.x + robot.vx * h, X1 + RM, X2 - RM);
      robot.y = borner(robot.y + robot.vy * h, Y1 + RM, MI - RM);
      if (pause > 0) return;
      palet.x += palet.vx * h;
      palet.y += palet.vy * h;
      if (chocDisques(moi, palet, 0.9) || chocDisques(robot, palet, 0.9)) {
        o.son('clic');
        if (Math.hypot(palet.vx, palet.vy) > 1500) o.etincelles(palet.x, palet.y, '#3ad1e6', 6, 400);
      }
      const v = Math.hypot(palet.vx, palet.vy);
      if (v > 3000) {
        palet.vx *= 3000 / v;
        palet.vy *= 3000 / v;
      }
      palet.vx *= 1 - 0.25 * h;
      palet.vy *= 1 - 0.25 * h;
      if (palet.x < X1 + RP) (palet.x = X1 + RP), (palet.vx = Math.abs(palet.vx) * 0.9), o.son('clic');
      if (palet.x > X2 - RP) (palet.x = X2 - RP), (palet.vx = -Math.abs(palet.vx) * 0.9), o.son('clic');
      const dansBut = Math.abs(palet.x - 500) < BUT - RP * 0.5;
      if (palet.y < Y1 + RP) {
        if (dansBut) return but(true);
        palet.y = Y1 + RP;
        palet.vy = Math.abs(palet.vy) * 0.9;
      }
      if (palet.y > Y2 - RP) {
        if (dansBut) return but(false);
        palet.y = Y2 - RP;
        palet.vy = -Math.abs(palet.vy) * 0.9;
      }
    }

    return {
      bas(p) {
        doigt = p.id;
        moi.cx = borner(p.x, X1 + RM, X2 - RM);
        moi.cy = borner(p.y - 60, MI + RM, Y2 - RM);
      },
      bouge(p) {
        if (p.id !== doigt) return;
        moi.cx = borner(p.x, X1 + RM, X2 - RM);
        moi.cy = borner(p.y - 60, MI + RM, Y2 - RM);
      },
      haut(p) {
        if (p.id === doigt) doigt = null;
      },
      etape(dt) {
        if (pause > 0) {
          pause -= dt;
          if (pause <= 0) engagement();
        }
        for (let i = 0; i < 8; i++) physique(dt / 8);
      },
      dessiner(g) {
        g.fillStyle = '#0d3b66';
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = '#e8f4ff';
        g.fillRect(X1, Y1, X2 - X1, Y2 - Y1);
        g.strokeStyle = '#e63946';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(X1, MI);
        g.lineTo(X2, MI);
        g.stroke();
        g.beginPath();
        g.arc(500, MI, 120, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#3a86ff';
        g.beginPath();
        g.arc(500, Y1, 220, 0, Math.PI);
        g.stroke();
        g.beginPath();
        g.arc(500, Y2, 220, Math.PI, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#111';
        g.fillRect(500 - BUT, Y1 - 24, BUT * 2, 24);
        g.fillRect(500 - BUT, Y2, BUT * 2, 24);
        g.strokeStyle = '#0a2540';
        g.lineWidth = 16;
        g.strokeRect(X1, Y1, X2 - X1, Y2 - Y1);
        const poussoir = (m, c) => {
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.beginPath();
          g.arc(m.x + 6, m.y + 8, RM, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = c;
          g.beginPath();
          g.arc(m.x, m.y, RM, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.beginPath();
          g.arc(m.x, m.y, RM * 0.45, 0, Math.PI * 2);
          g.fill();
        };
        poussoir(robot, '#6c757d');
        poussoir(moi, o.couleur);
        if (palet.x > 0) {
          g.fillStyle = '#111';
          g.beginPath();
          g.arc(palet.x, palet.y, RP, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ffd23f';
          g.lineWidth = 5;
          g.stroke();
        }
        g.font = '60px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('🤖', robot.x, robot.y);
        g.fillStyle = 'rgba(13,59,102,0.25)';
        g.font = '900 140px system-ui';
        g.fillText(`${contre}`, 500, MI - 260);
        g.fillText(`${pour}`, 500, MI + 260);
      },
    };
  },
});
