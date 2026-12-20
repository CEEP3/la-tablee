// Le Ping-pong en duel : la raquette suit le doigt ; frappe la balle sur le côté pour l'angler,
// en montant vite pour smasher. Premier à 11 points. Joueur en trop = contre le robot.
import { arcade, borner } from './arcade.js';
import { reseauDuel } from './duel-reseau.js';

const X1 = 160;
const X2 = 840;
const Y1 = 260;
const Y2 = 1640;
const MI = (Y1 + Y2) / 2;
const RB = 18;
const RR = 78; // rayon de la raquette
const GAGNE = 11;
const VMAX = 2600;

export const creer = arcade({
  emoji: '🏓',
  fond: '#0b2a4a',
  unite: 'points',
  temps: 150,
  duel: true,
  partie(o) {
    const r = reseauDuel(o, Y1 + Y2);
    const balle = { x: 500, y: Y2 - 120, vx: 0, vy: 0, s: 0 };
    const moi = { x: 500, y: Y2 + 60, vx: 0, vy: 0, cx: 500, cy: Y2 + 60 };
    const lui = { x: 500, y: Y1 - 60, vx: 0, vy: 0 };
    let pour = 0;
    let contre = 0;
    let service = 1; // 1 = moi (en bas), −1 = l'adversaire
    let attente = 1.2;
    let doigt = null;
    let etaisChef = r.chef;
    let termine = false;
    let echange = 0;
    const majInfo = () => o.info(`Toi ${pour} – ${contre} ${r.nom}`);
    majInfo();

    const etat = () => [balle.x, balle.y, balle.vx, balle.vy, moi.x, moi.y, pour, contre, balle.s, attente > 0 ? 1 : 0];

    function placerService() {
      attente = 1.2;
      echange = 0;
      Object.assign(balle, { vx: 0, vy: 0, s: 0 });
    }
    placerService();

    function effetPoint(pourMoi) {
      if (pourMoi) {
        o.annonce('Point !', 800);
        o.confettis(500, Y1 + 80, 40, 0.8);
        o.son('bon');
      } else {
        o.annonce(`Point pour ${r.nom}`, 900);
        o.flash('#ff4d6d', 0.25);
        o.son('aie');
      }
      o.vibrer(30);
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

    function point(pourMoi) {
      if (pourMoi) pour++;
      else contre++;
      if (echange >= 8) o.flotter(`Échange de ${echange} !`, 500, MI, '#ffd23f');
      effetPoint(pourMoi);
      // le service change tous les deux points
      if ((pour + contre) % 2 === 0) service = -service;
      placerService();
      r.evenement(pourMoi ? 'p1' : 'p2', etat());
      scores();
    }

    r.surEvenement = (ev) => {
      if (r.chef) return;
      if (ev === 'c') o.son('pop');
      else if (ev === 'p1' || ev === 'p2') effetPoint(ev === 'p2');
    };

    function suivreDoigt(h) {
      const vmax = 3000;
      moi.vx = borner((moi.cx - moi.x) / h, -vmax, vmax) * 0.6;
      moi.vy = borner((moi.cy - moi.y) / h, -vmax, vmax) * 0.6;
      moi.x += moi.vx * h;
      moi.y += moi.vy * h;
    }

    function adversaire(h) {
      let tx;
      let ty;
      let vitesse;
      if (r.robot) {
        const niveau = 650 + Math.min(900, o.t * 6 + pour * 40);
        tx = balle.vy < 0 ? balle.x + (Math.sin(o.t * 1.7) * 30) : 500 + (balle.x - 500) * 0.4;
        ty = Y1 - 60;
        vitesse = niveau;
      } else {
        tx = r.raquette ? r.raquette.x : 500;
        ty = r.raquette ? r.raquette.y : Y1 - 60;
        vitesse = 3000;
      }
      const dx = tx - lui.x;
      const dy = ty - lui.y;
      const d = Math.hypot(dx, dy) || 1;
      lui.vx = (dx / d) * Math.min(vitesse, d / h);
      lui.vy = (dy / d) * Math.min(vitesse, d / h);
      lui.x = borner(lui.x + lui.vx * h, 40, 960);
      lui.y = borner(lui.y + lui.vy * h, Y1 - 160, MI - 200);
    }

    function frappe(raq, sens) {
      // sens : −1 = la balle repart vers le haut (c'est moi qui frappe)
      const v = Math.min(VMAX, Math.max(900, Math.abs(balle.vy) * 1.05 + Math.max(0, -sens * raq.vy) * 0.35));
      balle.vy = sens * v;
      balle.vx = borner((balle.x - raq.x) * 7 + raq.vx * 0.3, -1300, 1300);
      balle.s = 0;
      echange++;
      o.son('pop');
      r.evenement('c', etat());
      if (v > 2000) o.etincelles(balle.x, balle.y, '#ffd23f', 10, 500);
    }

    function physique(h) {
      suivreDoigt(h);
      adversaire(h);
      if (attente > 0) {
        // la balle attend devant le serveur
        const srv = service > 0 ? moi : lui;
        balle.x = srv.x;
        balle.y = srv.y + (service > 0 ? -RR - 30 : RR + 30);
        return;
      }
      balle.x += balle.vx * h;
      balle.y += balle.vy * h;
      balle.s = Math.min(1, balle.s + (Math.abs(balle.vy) * h) / (Y2 - Y1));
      if (balle.x < X1 - 60 + RB) (balle.x = X1 - 60 + RB), (balle.vx = Math.abs(balle.vx));
      if (balle.x > X2 + 60 - RB) (balle.x = X2 + 60 - RB), (balle.vx = -Math.abs(balle.vx));
      if (balle.vy > 0 && Math.hypot(balle.x - moi.x, balle.y - moi.y) < RR + RB) frappe(moi, -1);
      else if (balle.vy < 0 && Math.hypot(balle.x - lui.x, balle.y - lui.y) < RR + RB) frappe(lui, 1);
      if (balle.y > Y2 + 230) point(false);
      else if (balle.y < Y1 - 230) point(true);
    }

    function viser(p) {
      moi.cx = borner(p.x, 40, 960);
      moi.cy = borner(p.y - 70, MI + 200, Y2 + 140);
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
          const e = r.recu.e;
          Object.assign(balle, { x: 1000 - e[0], y: Y1 + Y2 - e[1], vx: -e[2], vy: -e[3], s: e[8] || 0 });
          Object.assign(lui, { x: 1000 - e[4], y: Y1 + Y2 - e[5] });
          attente = e[9] ? 1 : 0;
        }
        etaisChef = r.chef;
        if (r.chef) {
          if (attente > 0) {
            attente -= dt;
            if (attente <= 0) {
              const v = 950;
              balle.vy = service > 0 ? -v : v;
              balle.vx = (o.hasard() - 0.5) * 400;
              balle.s = 0;
              o.son('tic');
            }
          }
          for (let i = 0; i < 6; i++) physique(dt / 6);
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
        // Sol de la salle, table bleue avec ses lignes, filet
        g.fillStyle = '#17324f';
        g.fillRect(0, 0, 1000, 1800);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(X1 + 14, Y1 + 18, X2 - X1, Y2 - Y1);
        const tb = g.createLinearGradient(X1, 0, X2, 0);
        tb.addColorStop(0, '#1d5fa8');
        tb.addColorStop(0.5, '#2a7bd1');
        tb.addColorStop(1, '#1d5fa8');
        g.fillStyle = tb;
        g.fillRect(X1, Y1, X2 - X1, Y2 - Y1);
        g.strokeStyle = '#fff';
        g.lineWidth = 8;
        g.strokeRect(X1 + 4, Y1 + 4, X2 - X1 - 8, Y2 - Y1 - 8);
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(500, Y1);
        g.lineTo(500, Y2);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.font = '900 150px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`${contre}`, 500, MI - 300);
        g.fillText(`${pour}`, 500, MI + 300);
        // filet
        g.fillStyle = '#e9ecef';
        g.fillRect(X1 - 40, MI - 6, X2 - X1 + 80, 12);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        for (let x = X1 - 40; x < X2 + 40; x += 14) g.fillRect(x, MI - 14, 2, 22);
        g.fillStyle = '#495057';
        g.fillRect(X1 - 52, MI - 16, 14, 32);
        g.fillRect(X2 + 38, MI - 16, 14, 32);
        // Ma vue : balle et raquette d'en face
        let bv;
        let av;
        let s;
        let enAttente;
        if (r.chef) {
          bv = balle;
          av = lui;
          s = balle.s;
          enAttente = attente > 0;
        } else if (r.recu) {
          const e = r.recu.e;
          const a = r.age();
          bv = r.vue(e[0] + e[2] * a, e[1] + e[3] * a);
          av = r.vue(e[4], e[5]);
          s = e[8] || 0;
          enAttente = !!e[9];
        } else {
          bv = null;
          av = { x: 500, y: Y1 - 60 };
        }
        const raquette = (m, c, bas) => {
          const sens = bas ? 1 : -1;
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath();
          g.arc(m.x + 10, m.y + 14, RR, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#b07d48';
          g.fillRect(m.x - 14, m.y + sens * (RR - 10) - (bas ? 0 : 70), 28, 70);
          const d = g.createRadialGradient(m.x - 25, m.y - 25, 5, m.x, m.y, RR);
          d.addColorStop(0, '#ff8a8a');
          d.addColorStop(1, c);
          g.fillStyle = d;
          g.beginPath();
          g.arc(m.x, m.y, RR, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#222';
          g.lineWidth = 6;
          g.stroke();
        };
        raquette(av, r.robot ? '#6c757d' : o.duel?.joueur?.couleur || '#6c757d', false);
        if (bv) {
          // hauteur de la balle (rebond sur la moitié d'en face), pour l'ombre
          const z = enAttente ? 30 : s < 0.75 ? Math.sin((Math.PI * s) / 0.75) * 70 : Math.sin((Math.PI * (s - 0.75)) / 0.5) * 35;
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.beginPath();
          g.ellipse(bv.x + z * 0.3, bv.y + z * 0.4, RB, RB * 0.6, 0, 0, Math.PI * 2);
          g.fill();
          const bd = g.createRadialGradient(bv.x - 6, bv.y - z - 6, 2, bv.x, bv.y - z, RB * (1 + z / 200));
          bd.addColorStop(0, '#fff');
          bd.addColorStop(1, '#ffb347');
          g.fillStyle = bd;
          g.beginPath();
          g.arc(bv.x, bv.y - z, RB * (1 + z / 200), 0, Math.PI * 2);
          g.fill();
        }
        raquette(moi, o.couleur, true);
        g.fillStyle = '#fff';
        g.font = 'bold 36px system-ui';
        g.fillText(`contre ${r.nom}`, 500, Y1 - 190);
        if (enAttente && bv) {
          g.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 6)})`;
          g.font = 'bold 34px system-ui';
          g.fillText('Service…', 500, MI + 120);
        }
      },
    };
  },
});
