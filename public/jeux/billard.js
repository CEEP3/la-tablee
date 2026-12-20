// Le Billard : lance-pierre sur la bille blanche, empocher un maximum de billes en un nombre de coups limité.
import { arcade, chocDisques, dessinerVisee, freiner, lancePierre } from './arcade.js';

const X1 = 110;
const X2 = 890;
const Y1 = 170;
const Y2 = 1630;
const R = 25;
const RP = 46; // trous
const TROUS = [
  [X1, Y1], [X2, Y1], [X1, (Y1 + Y2) / 2], [X2, (Y1 + Y2) / 2], [X1, Y2], [X2, Y2],
];
const DEPART = { x: 500, y: 1330 };

export const creer = arcade({
  emoji: '🎱',
  fond: '#3b2414',
  unite: 'points',
  partie(o) {
    let coups = Math.max(6, Math.round(10 * o.facteur));
    const billes = [];
    const couleurs = ['#ffd23f', '#e63946'];
    // Triangle de 15 billes, la noire au milieu.
    let n = 0;
    for (let rangee = 0; rangee < 5; rangee++) {
      for (let i = 0; i <= rangee; i++) {
        const noire = rangee === 2 && i === 1;
        billes.push({ x: 500 + (i - rangee / 2) * (2 * R + 1), y: 560 - rangee * (R * 1.75 + 1), vx: 0, vy: 0, r: R, m: 1, couleur: noire ? '#111' : couleurs[n++ % 2], noire, dedans: false });
      }
    }
    const blanche = { x: DEPART.x, y: DEPART.y, vx: 0, vy: 0, r: R, m: 1, couleur: '#fafafa', blanche: true, dedans: false };
    billes.push(blanche);
    let tir = null;
    let enMouvement = false;
    let empocheesCeCoup = 0;
    o.info(`Coups : ${coups}`);

    const immobile = () => billes.every((b) => b.dedans || (b.vx === 0 && b.vy === 0));

    function finCoup() {
      enMouvement = false;
      if (empocheesCeCoup >= 2) {
        const bonus = 50 * (empocheesCeCoup - 1);
        o.ajouter(bonus, 500, 900, `Combo +${bonus}`);
        o.annonce(`Combo ×${empocheesCeCoup} !`);
        o.confettis(500, 900, 40 * empocheesCeCoup);
      }
      if (blanche.dedans) {
        blanche.dedans = false;
        Object.assign(blanche, { x: DEPART.x, y: DEPART.y, vx: 0, vy: 0 });
        // si la place est prise, on décale
        while (billes.some((b) => b !== blanche && !b.dedans && Math.hypot(b.x - blanche.x, b.y - blanche.y) < 2 * R)) blanche.x += 2 * R;
      }
      const restantes = billes.filter((b) => !b.blanche && !b.dedans).length;
      if (restantes === 0) {
        o.ajouter(100 * coups, 500, 900, `Table vide ! +${100 * coups}`);
        o.feuArtifice(500, 900, '🎱 Table nettoyée !');
        o.pluie(150);
        return o.fini();
      }
      if (coups <= 0) return o.fini();
      o.info(`Coups : ${coups}`);
    }

    function trou(b) {
      for (const [x, y] of TROUS) if (Math.hypot(b.x - x, b.y - y) < RP) return true;
      return false;
    }

    function physique(h) {
      for (const b of billes) {
        if (b.dedans) continue;
        b.x += b.vx * h;
        b.y += b.vy * h;
      }
      for (let i = 0; i < billes.length; i++) {
        if (billes[i].dedans) continue;
        for (let j = i + 1; j < billes.length; j++) if (!billes[j].dedans && chocDisques(billes[i], billes[j], 0.95) && Math.hypot(billes[i].vx - billes[j].vx, billes[i].vy - billes[j].vy) > 200) o.son('clic');
      }
      for (const b of billes) {
        if (b.dedans) continue;
        if (trou(b)) {
          b.dedans = true;
          b.vx = b.vy = 0;
          if (b.blanche) {
            o.ajouter(-100, 500, 900, 'Blanche ! −100');
            o.flash('#ff4d6d', 0.3);
            o.secousse(12);
            o.son('faux');
          } else {
            o.ajouter(b.noire ? 200 : 100, b.x, b.y - 40);
            o.etincelles(b.x, b.y, b.couleur, 16, 500);
            o.onde(b.x, b.y, '#fff', 90);
            empocheesCeCoup++;
            o.son('bon');
            o.vibrer(25);
          }
          continue;
        }
        const pres = TROUS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < RP + R * 0.8);
        if (!pres) {
          if (b.x < X1 + R) (b.x = X1 + R), (b.vx = Math.abs(b.vx) * 0.8);
          if (b.x > X2 - R) (b.x = X2 - R), (b.vx = -Math.abs(b.vx) * 0.8);
          if (b.y < Y1 + R) (b.y = Y1 + R), (b.vy = Math.abs(b.vy) * 0.8);
          if (b.y > Y2 - R) (b.y = Y2 - R), (b.vy = -Math.abs(b.vy) * 0.8);
        }
        freiner(b, h, 260, 0.35);
      }
    }

    // Première bille touchée sur la ligne de visée (pour la bille fantôme).
    function fantome(nx, ny) {
      let meilleur = null;
      for (const b of billes) {
        if (b.blanche || b.dedans) continue;
        const ox = b.x - blanche.x;
        const oy = b.y - blanche.y;
        const t = ox * nx + oy * ny;
        if (t <= 0) continue;
        const d2 = ox * ox + oy * oy - t * t;
        if (d2 > 4 * R * R) continue;
        const tt = t - Math.sqrt(4 * R * R - d2);
        if (!meilleur || tt < meilleur.t) meilleur = { t: tt, b };
      }
      return meilleur;
    }

    return {
      bas(p) {
        if (enMouvement || coups <= 0) return;
        tir = { p, ...lancePierre(p) };
      },
      bouge(p) {
        if (tir && tir.p.id === p.id) Object.assign(tir, lancePierre(p));
      },
      haut(p) {
        if (!tir || tir.p.id !== p.id) return;
        const t = lancePierre(p);
        tir = null;
        if (t.d < 25) return;
        const v = 300 + t.force * 2500;
        blanche.vx = t.nx * v;
        blanche.vy = t.ny * v;
        coups--;
        empocheesCeCoup = 0;
        enMouvement = true;
        o.son('tir');
      },
      etape(dt) {
        const pas = 8;
        for (let i = 0; i < pas; i++) physique(dt / pas);
        if (enMouvement && immobile()) finCoup();
      },
      dessiner(g) {
        g.fillStyle = '#3b2414';
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = '#6b3e1f';
        g.fillRect(X1 - 55, Y1 - 55, X2 - X1 + 110, Y2 - Y1 + 110);
        const tapis = g.createRadialGradient(500, 900, 100, 500, 900, 900);
        tapis.addColorStop(0, '#1e9e5a');
        tapis.addColorStop(1, '#0f6b3a');
        g.fillStyle = tapis;
        g.fillRect(X1, Y1, X2 - X1, Y2 - Y1);
        g.strokeStyle = 'rgba(255,255,255,0.15)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(X1, DEPART.y);
        g.lineTo(X2, DEPART.y);
        g.stroke();
        for (const [x, y] of TROUS) {
          g.fillStyle = '#0a0a0a';
          g.beginPath();
          g.arc(x, y, RP, 0, Math.PI * 2);
          g.fill();
        }
        for (const b of billes) {
          if (b.dedans) continue;
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath();
          g.arc(b.x + 5, b.y + 6, R, 0, Math.PI * 2);
          g.fill();
          const r = g.createRadialGradient(b.x - 8, b.y - 8, 2, b.x, b.y, R);
          r.addColorStop(0, '#fff');
          r.addColorStop(0.3, b.couleur);
          r.addColorStop(1, b.noire ? '#000' : shade(b.couleur));
          g.fillStyle = r;
          g.beginPath();
          g.arc(b.x, b.y, R, 0, Math.PI * 2);
          g.fill();
          if (b.noire) {
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(b.x, b.y, 10, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#000';
            g.font = 'bold 14px system-ui';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('8', b.x, b.y + 1);
          }
        }
        if (tir && tir.d > 25) {
          const f = fantome(tir.nx, tir.ny);
          const l = f ? f.t : 1400;
          g.strokeStyle = 'rgba(255,255,255,0.6)';
          g.lineWidth = 3;
          g.setLineDash([12, 10]);
          g.beginPath();
          g.moveTo(blanche.x, blanche.y);
          g.lineTo(blanche.x + tir.nx * l, blanche.y + tir.ny * l);
          g.stroke();
          g.setLineDash([]);
          if (f) {
            g.strokeStyle = 'rgba(255,255,255,0.8)';
            g.beginPath();
            g.arc(blanche.x + tir.nx * l, blanche.y + tir.ny * l, R, 0, Math.PI * 2);
            g.stroke();
          }
          // queue
          const recul = 40 + tir.force * 160;
          g.strokeStyle = '#c8a26b';
          g.lineWidth = 16;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(blanche.x - tir.nx * (R + recul), blanche.y - tir.ny * (R + recul));
          g.lineTo(blanche.x - tir.nx * (R + recul + 600), blanche.y - tir.ny * (R + recul + 600));
          g.stroke();
          dessinerVisee(g, blanche.x, blanche.y, tir.nx, tir.ny, tir.force, 'rgba(0,0,0,0)');
        } else if (!enMouvement) {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = 'bold 36px system-ui';
          g.textAlign = 'center';
          g.fillText('Tire en arrière, puis relâche', 500, 1730);
        }
      },
    };
  },
});

function shade(c) {
  return c === '#ffd23f' ? '#b8860b' : c === '#e63946' ? '#7a1018' : '#999';
}
