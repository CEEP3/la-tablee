// L'Air hockey en duel : deux joueurs, deux téléphones, un palet. Premier à 7 buts.
// Chacun se voit en bas ; l'arbitre (un des deux téléphones) fait la physique. Joueur en trop = contre le robot.
import { arcade, borner, chocDisques } from './arcade.js';
import { reseauDuel } from './duel-reseau.js';

const X1 = 60;
const X2 = 940;
const Y1 = 200;
const Y2 = 1700;
const MI = (Y1 + Y2) / 2;
const BUT = 170;
const RP = 38;
const RM = 62;
const GAGNE = 7;

export const creer = arcade({
  emoji: '🏒',
  fond: '#071a33',
  unite: 'buts',
  temps: 120,
  duel: true,
  partie(o) {
    const r = reseauDuel(o, Y1 + Y2);
    const palet = { x: 500, y: MI, vx: 0, vy: 0, r: RP, m: 1 };
    const moi = { x: 500, y: Y2 - 200, vx: 0, vy: 0, r: RM, m: 1000, cx: 500, cy: Y2 - 200 };
    const lui = { x: 500, y: Y1 + 200, vx: 0, vy: 0, r: RM, m: 1000 };
    let pour = 0;
    let contre = 0;
    let pause = 0;
    let doigt = null;
    let engage = 1;
    let etaisChef = r.chef;
    let termine = false;
    const majInfo = () => o.info(`Toi ${pour} – ${contre} ${r.nom}`);
    majInfo();

    function engagement() {
      Object.assign(palet, { x: 500, y: engage > 0 ? MI + 200 : MI - 200, vx: 0, vy: 0 });
    }
    engagement();

    // Effets d'un but, vus de mon côté
    function effetBut(pourMoi) {
      if (pourMoi) {
        o.annonce('🏒 BUT !', 1000);
        o.confettis(500, Y1 + 60, 80, 1);
        o.flash('#ffd23f', 0.3);
        o.son('bon');
      } else {
        o.annonce(`${r.nom} marque…`, 1000);
        o.flash('#ff4d6d', 0.35);
        o.secousse(20);
        o.son('aie');
      }
      o.vibrer([50, 30, 50]);
    }

    function scores() {
      o.fixer(pour);
      o.fixerAutre(contre);
      majInfo();
      if (!termine && (pour >= GAGNE || contre >= GAGNE)) {
        termine = true;
        o.annonce(pour > contre ? '🏆 VICTOIRE !' : 'Défaite…', 2000);
        if (pour > contre) o.feuArtifice(500, 700);
        setTimeout(() => o.fini(), 1200);
      }
    }

    function but(pourMoi) {
      if (pourMoi) pour++;
      else contre++;
      effetBut(pourMoi);
      engage = pourMoi ? -1 : 1;
      pause = 1;
      palet.vx = palet.vy = 0;
      palet.x = -500;
      r.evenement(pourMoi ? 'b1' : 'b2', etat());
      scores();
    }

    const etat = () => [palet.x, palet.y, palet.vx, palet.vy, moi.x, moi.y, pour, contre];

    r.surEvenement = (ev) => {
      if (r.chef) return;
      if (ev === 'c') o.son('clic');
      else if (ev === 'b1' || ev === 'b2') effetBut(ev === 'b2');
    };

    function suivreDoigt(h) {
      const vmax = 3200;
      moi.vx = borner((moi.cx - moi.x) / h, -vmax, vmax) * 0.5;
      moi.vy = borner((moi.cy - moi.y) / h, -vmax, vmax) * 0.5;
      moi.x += moi.vx * h;
      moi.y += moi.vy * h;
    }

    function adversaire(h) {
      let tx;
      let ty;
      let vitesse;
      if (r.robot) {
        const force = 0.55 + Math.min(0.45, o.t / 150 + pour * 0.04);
        tx = palet.x;
        ty = Y1 + 150;
        if (palet.y < MI && palet.x > 0) {
          ty = palet.y - (palet.vy > 0 ? 0 : 40);
          tx = palet.x + (palet.x - 500) * 0.15;
        } else tx = 500 + (palet.x - 500) * 0.5;
        vitesse = 900 + force * 1300;
      } else {
        // la raquette de l'autre téléphone (déjà dans mon monde : moitié haute)
        tx = r.raquette ? r.raquette.x : 500;
        ty = r.raquette ? r.raquette.y : Y1 + 200;
        vitesse = 3200;
      }
      const dx = tx - lui.x;
      const dy = ty - lui.y;
      const d = Math.hypot(dx, dy) || 1;
      lui.vx = (dx / d) * Math.min(vitesse, d / h);
      lui.vy = (dy / d) * Math.min(vitesse, d / h);
      lui.x = borner(lui.x + lui.vx * h, X1 + RM, X2 - RM);
      lui.y = borner(lui.y + lui.vy * h, Y1 + RM, MI - RM);
    }

    function physique(h) {
      suivreDoigt(h);
      adversaire(h);
      if (pause > 0) return;
      palet.x += palet.vx * h;
      palet.y += palet.vy * h;
      if (chocDisques(moi, palet, 0.9) || chocDisques(lui, palet, 0.9)) {
        o.son('clic');
        r.evenement('c', etat());
        if (Math.hypot(palet.vx, palet.vy) > 1500) o.etincelles(palet.x, palet.y, '#3ad1e6', 6, 400);
      }
      const v = Math.hypot(palet.vx, palet.vy);
      if (v > 3000) {
        palet.vx *= 3000 / v;
        palet.vy *= 3000 / v;
      }
      palet.vx *= 1 - 0.25 * h;
      palet.vy *= 1 - 0.25 * h;
      if (palet.x < X1 + RP) (palet.x = X1 + RP), (palet.vx = Math.abs(palet.vx) * 0.9);
      if (palet.x > X2 - RP) (palet.x = X2 - RP), (palet.vx = -Math.abs(palet.vx) * 0.9);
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

    function viser(p) {
      moi.cx = borner(p.x, X1 + RM, X2 - RM);
      moi.cy = borner(p.y - 60, MI + RM, Y2 - RM);
    }

    return {
      bas(p) {
        doigt = p.id;
        viser(p);
      },
      bouge(p) {
        if (p.id === doigt) viser(p);
      },
      haut(p) {
        if (p.id === doigt) doigt = null;
      },
      recevoir: (m) => r.recevoir(m),
      etape(dt) {
        if (r.chef && !etaisChef && r.recu) {
          // L'arbitre est parti : je reprends la partie là où elle en était (vue retournée).
          const e = r.recu.e;
          Object.assign(palet, { x: 1000 - e[0], y: Y1 + Y2 - e[1], vx: -e[2], vy: -e[3] });
          Object.assign(lui, { x: 1000 - e[4], y: Y1 + Y2 - e[5] });
        }
        etaisChef = r.chef;
        if (r.chef) {
          if (pause > 0) {
            pause -= dt;
            if (pause <= 0) engagement();
          }
          for (let i = 0; i < 8; i++) physique(dt / 8);
          r.etat(dt, etat());
        } else {
          for (let i = 0; i < 4; i++) suivreDoigt(dt / 4);
          const w = r.vue(moi.x, moi.y);
          r.maRaquette(dt, w.x, w.y);
          if (r.recu) {
            const e = r.recu.e;
            if (e[7] !== pour || e[6] !== contre) {
              pour = e[7];
              contre = e[6];
              scores();
            }
          }
        }
      },
      dessiner(g) {
        const t = performance.now() / 1000;
        // Table : glace bleutée, trous d'air, bandes lumineuses
        const glace = g.createLinearGradient(0, Y1, 0, Y2);
        glace.addColorStop(0, '#dff3ff');
        glace.addColorStop(0.5, '#f7fcff');
        glace.addColorStop(1, '#dff3ff');
        g.fillStyle = glace;
        g.fillRect(X1, Y1, X2 - X1, Y2 - Y1);
        g.fillStyle = 'rgba(40,80,140,0.14)';
        for (let y = Y1 + 40; y < Y2; y += 60) for (let x = X1 + 40; x < X2; x += 60) g.fillRect(x - 2, y - 2, 4, 4);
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
        g.fillStyle = 'rgba(13,59,102,0.16)';
        g.font = '900 150px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`${contre}`, 500, MI - 270);
        g.fillText(`${pour}`, 500, MI + 270);
        // bandes néon et buts
        g.shadowBlur = 24;
        g.shadowColor = '#3ad1e6';
        g.strokeStyle = '#3ad1e6';
        g.lineWidth = 14;
        g.strokeRect(X1 - 7, Y1 - 7, X2 - X1 + 14, Y2 - Y1 + 14);
        g.shadowColor = '#ff4d8d';
        g.fillStyle = '#ff4d8d';
        g.fillRect(500 - BUT, Y1 - 30, BUT * 2, 26);
        g.fillRect(500 - BUT, Y2 + 4, BUT * 2, 26);
        g.shadowBlur = 0;
        g.fillStyle = '#05070f';
        g.fillRect(500 - BUT + 8, Y1 - 22, BUT * 2 - 16, 16);
        g.fillRect(500 - BUT + 8, Y2 + 6, BUT * 2 - 16, 16);
        // Où sont le palet et le poussoir d'en face, de mon point de vue
        let pv;
        let av;
        if (r.chef) {
          pv = palet.x > 0 ? palet : null;
          av = lui;
        } else if (r.recu) {
          const e = r.recu.e;
          const a = r.age();
          pv = e[0] > 0 ? r.vue(borner(e[0] + e[2] * a, X1 + RP, X2 - RP), borner(e[1] + e[3] * a, Y1 + RP, Y2 - RP)) : null;
          av = r.vue(e[4], e[5]);
        } else av = { x: 500, y: Y1 + 200 };
        const poussoir = (m, c, etiquette) => {
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.beginPath();
          g.arc(m.x + 7, m.y + 10, RM, 0, Math.PI * 2);
          g.fill();
          const d = g.createRadialGradient(m.x - 20, m.y - 22, 4, m.x, m.y, RM);
          d.addColorStop(0, '#fff');
          d.addColorStop(0.35, c);
          d.addColorStop(1, '#111');
          g.fillStyle = d;
          g.beginPath();
          g.arc(m.x, m.y, RM, 0, Math.PI * 2);
          g.fill();
          const k = g.createRadialGradient(m.x - 8, m.y - 10, 2, m.x, m.y, RM * 0.45);
          k.addColorStop(0, '#fff');
          k.addColorStop(1, c);
          g.fillStyle = k;
          g.beginPath();
          g.arc(m.x, m.y, RM * 0.42, 0, Math.PI * 2);
          g.fill();
          if (etiquette) {
            g.font = '44px system-ui';
            g.fillText(etiquette, m.x, m.y + 2);
          }
        };
        const advCouleur = r.robot ? '#6c757d' : o.duel?.joueur?.couleur || '#6c757d';
        poussoir(av, advCouleur, r.robot ? '🤖' : o.duel?.joueur?.emoji);
        poussoir(moi, o.couleur, o.emoji);
        if (pv) {
          const v = r.chef ? Math.hypot(palet.vx, palet.vy) : 0;
          if (v > 1200) {
            g.globalCompositeOperation = 'lighter';
            g.fillStyle = 'rgba(58,209,230,0.35)';
            g.beginPath();
            g.arc(pv.x - palet.vx * 0.02, pv.y - palet.vy * 0.02, RP, 0, Math.PI * 2);
            g.fill();
            g.globalCompositeOperation = 'source-over';
          }
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath();
          g.arc(pv.x + 5, pv.y + 7, RP, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#16181f';
          g.beginPath();
          g.arc(pv.x, pv.y, RP, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ffd23f';
          g.lineWidth = 6;
          g.stroke();
        }
        // Nom de l'adversaire en haut
        g.fillStyle = '#fff';
        g.font = 'bold 36px system-ui';
        g.fillText(`contre ${r.nom}`, 500, Y1 - 70);
        if (!r.robot && !r.recu && !r.chef) {
          g.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 5)})`;
          g.fillText('Connexion avec l’adversaire…', 500, MI);
        }
      },
    };
  },
});
