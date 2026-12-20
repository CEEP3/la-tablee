// Le Chamboule-tout : une pyramide de boîtes, trois balles. Direction du geste = gauche/droite, vitesse = hauteur.
import { arcade, borner } from './arcade.js';

const Y0 = 940; // dessus de l'étagère
const LB = 110; // boîte
const HB = 140;
const COULEURS = ['#e63946', '#3a86ff', '#ffbe0b', '#8338ec', '#06d6a0', '#fb5607'];

export const creer = arcade({
  emoji: '🥫',
  fond: '#5a1e1e',
  unite: 'points',
  partie(o) {
    const N = Math.max(2, Math.round(3 * o.facteur));
    let manche = 0;
    let balles = 3;
    let boites = [];
    let lancer = null;
    let pause = 0;

    function pyramide() {
      boites = [];
      for (let r = 0; r < 4; r++) {
        const n = 4 - r;
        for (let i = 0; i < n; i++) {
          boites.push({ r, i, x: 500 + (i - (n - 1) / 2) * (LB + 4), y: Y0 - (r + 1) * (HB + 2), tombe: false, vx: 0, vy: 0, rot: 0, vr: 0, couleur: COULEURS[Math.floor(o.hasard() * COULEURS.length)], delai: 0 });
        }
      }
      balles = 3;
      o.info(`Manche ${manche + 1}/${N} · ${'⚾'.repeat(balles)}`);
    }
    pyramide();

    const trouver = (r, i) => boites.find((b) => b.r === r && b.i === i);

    function faireTomber(b, vx, vy) {
      if (b.tombe) return;
      b.tombe = true;
      b.vx = vx;
      b.vy = vy;
      b.vr = (o.hasard() - 0.5) * 14;
      o.ajouter(10, b.x, b.y);
      o.etincelles(b.x, b.y + HB / 2, '#fff', 8, 450);
      o.son('clic');
    }

    function impact(x, y) {
      let touche = false;
      for (const b of boites) {
        if (b.tombe) continue;
        const cx = borner(x, b.x - LB / 2, b.x + LB / 2);
        const cy = borner(y, b.y, b.y + HB);
        if (Math.hypot(x - cx, y - cy) < 38) {
          touche = true;
          const sens = b.x >= x ? 1 : -1;
          faireTomber(b, sens * (250 + o.hasard() * 300), -300 - o.hasard() * 300);
          // la boîte voisine est souvent emportée aussi
          for (const v of [trouver(b.r, b.i - 1), trouver(b.r, b.i + 1)]) if (v && !v.tombe && o.hasard() < 0.45) v.delai = 0.08;
        }
      }
      if (touche) {
        o.vibrer(25);
        o.secousse(8);
        o.onde(x, y, '#fff', 110);
      }
      else o.son('faux');
    }

    function finDeBalle() {
      const restantes = boites.filter((b) => !b.tombe).length;
      if (restantes === 0) {
        const bonus = 50 + balles * 20;
        o.ajouter(bonus, 500, 600, `Tout chamboulé ! +${bonus}`);
        o.feuArtifice(500, 600, '💥 TOUT CHAMBOULÉ !');
        pause = 1.4;
      } else if (balles <= 0) pause = 1.2;
      o.info(`Manche ${manche + 1}/${N} · ${'⚾'.repeat(balles)}`);
    }

    return {
      haut(p) {
        if (lancer || pause > 0 || balles <= 0) return;
        const s = -p.vy;
        if (s < 500) return;
        const ang = borner(Math.atan2(p.vx, s), -0.4, 0.4);
        const x = 500 + ang * 1000;
        const y = Y0 + 80 - (s - 1000) * 0.42;
        lancer = { x, y, t: 0 };
        balles--;
        o.son('tir');
      },
      etape(dt) {
        if (lancer) {
          lancer.t += dt / 0.45;
          if (lancer.t >= 1) {
            const { x, y } = lancer;
            lancer = null;
            if (y < Y0 + 10) impact(x, y);
            else o.flotter('Trop court !', x, Y0 + 60);
            finDeBalle();
          }
        }
        // les boîtes sans appui tombent à leur tour
        for (const b of boites) {
          if (b.tombe) {
            b.vy += 2600 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.rot += b.vr * dt;
            continue;
          }
          if (b.delai > 0) {
            b.delai -= dt;
            if (b.delai <= 0) faireTomber(b, (o.hasard() - 0.5) * 500, -150);
            continue;
          }
          if (b.r > 0) {
            const a = trouver(b.r - 1, b.i);
            const c = trouver(b.r - 1, b.i + 1);
            if ((a && a.tombe && a.y > b.y + HB + 30) || (c && c.tombe && c.y > b.y + HB + 30)) faireTomber(b, (a?.tombe ? -1 : 1) * (100 + o.hasard() * 200), 0);
          }
        }
        if (pause > 0) {
          pause -= dt;
          if (pause <= 0) {
            manche++;
            if (manche >= N) return o.fini();
            pyramide();
          }
        }
      },
      dessiner(g) {
        // planches du stand
        for (let x = 0; x < 1000; x += 100) {
          g.fillStyle = x % 200 ? '#6b2b2b' : '#5a2323';
          g.fillRect(x, 0, 100, 1800);
        }
        // auvent rayé
        for (let x = 0; x < 1000; x += 100) {
          g.fillStyle = x % 200 ? '#fff' : '#e63946';
          g.fillRect(x, 120, 100, 150);
          g.beginPath();
          g.arc(x + 50, 270, 50, 0, Math.PI);
          g.fill();
        }
        // étagère
        g.fillStyle = '#8b5a2b';
        g.fillRect(150, Y0, 700, 24);
        g.fillStyle = '#6b4220';
        g.fillRect(150, Y0 + 24, 700, 40);
        // boîtes
        for (const b of boites) {
          g.save();
          g.translate(b.x, b.y + HB / 2);
          g.rotate(b.rot);
          const d = g.createLinearGradient(-LB / 2, 0, LB / 2, 0);
          d.addColorStop(0, '#999');
          d.addColorStop(0.3, '#eee');
          d.addColorStop(1, '#777');
          g.fillStyle = d;
          g.fillRect(-LB / 2, -HB / 2, LB, HB);
          g.fillStyle = b.couleur;
          g.fillRect(-LB / 2, -HB / 2 + 30, LB, HB - 60);
          g.fillStyle = 'rgba(255,255,255,0.8)';
          g.font = 'bold 30px system-ui';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('★', 0, 0);
          g.fillStyle = '#bbb';
          g.beginPath();
          g.ellipse(0, -HB / 2, LB / 2, 10, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
        // sol et comptoir
        g.fillStyle = '#3d1a0f';
        g.fillRect(0, 1380, 1000, 420);
        g.fillStyle = '#c68b59';
        g.fillRect(0, 1380, 1000, 30);
        // balle en vol
        const balle = (x, y, r) => {
          const d = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
          d.addColorStop(0, '#fff');
          d.addColorStop(1, o.couleur);
          g.fillStyle = d;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        };
        if (lancer) {
          const k = Math.min(1, lancer.t);
          const x = 500 + (lancer.x - 500) * k;
          const y = 1600 + (lancer.y - 1600) * k - Math.sin(k * Math.PI) * 180;
          balle(x, y, 48 - 26 * k);
        } else if (balles > 0 && pause <= 0) {
          balle(500, 1600, 48);
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = 'bold 38px system-ui';
          g.textAlign = 'center';
          g.fillText('↑ Lance vers les boîtes', 500, 1730);
        }
      },
    };
  },
});
