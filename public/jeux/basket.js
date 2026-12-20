// Le Panier : tir en 3D (vu de face). On glisse vers le haut : vitesse du geste = force, direction = visée.
import { arcade, borner } from './arcade.js';

const G = 9.81;
const ZP = 4.2; // distance du panier (m)
const YP = 3.05; // hauteur du cercle
const RC = 0.23; // rayon du cercle
const RBAL = 0.12;
const ANGLE = (52 * Math.PI) / 180;
const V_IDEAL = Math.sqrt((G * ZP * ZP) / (2 * Math.cos(ANGLE) ** 2 * (ZP * Math.tan(ANGLE) - (YP - 1.25))));

export const creer = arcade({
  emoji: '🏀',
  fond: '#3d2c5c',
  unite: 'points',
  temps: 45,
  partie(o) {
    const cam = { y: 1.7, z: -2.2, f: 1150 };
    const horizon = 760;
    const proj = (x, y, z) => {
      const k = cam.f / (z - cam.z);
      return { x: 500 + x * k, y: horizon - (y - cam.y) * k, k };
    };
    let px = 0; // position du panier (bouge avec le temps)
    let ballon = null;
    let serie = 0;
    let enFeu = false;
    let doigt = null;
    const pret = () => !ballon;

    function nouveau() {
      ballon = null;
    }

    return {
      bas(p) {
        if (pret()) doigt = p.id;
      },
      haut(p) {
        if (p.id !== doigt || !pret()) return;
        doigt = null;
        const vitesse = Math.hypot(p.vx, p.vy);
        if (p.vy > -300 || vitesse < 400) return;
        // Un peu d'aide : l'écart de force est atténué (sinon presque impossible au doigt).
        const ratio = borner(vitesse / 2600, 0.4, 1.8);
        const v = V_IDEAL * (1 + (ratio - 1) * 0.14);
        const lat = borner(p.vx / -p.vy, -1.2, 1.2);
        const vh = v * Math.cos(ANGLE);
        ballon = { x: 0, y: 1.25, z: 0, vx: vh * lat * 0.25, vy: v * Math.sin(ANGLE), vz: vh, touche: false, marque: false, t: 0, rot: 0 };
        o.son('tir');
      },
      etape(dt) {
        // Le panier se met à bouger au bout d'un moment
        if (o.t > 15) px = Math.sin((o.t - 15) * 0.8) * Math.min(1.1, (o.t - 15) * 0.05);
        if (!ballon) return;
        const b = ballon;
        const pas = 6;
        const h = dt / pas;
        for (let s = 0; s < pas; s++) {
          b.vy -= G * h;
          const yAvant = b.y;
          b.x += b.vx * h;
          b.y += b.vy * h;
          b.z += b.vz * h;
          b.rot += h * 8;
          // panneau
          if (b.z > ZP + RC + 0.15 - RBAL && b.z < ZP + RC + 0.35 && b.y > 2.9 && b.y < 4.0 && Math.abs(b.x - px) < 0.9 && b.vz > 0) {
            b.vz = -b.vz * 0.55;
            b.touche = true;
            o.son('clic');
          }
          // cercle : 16 points du tour du cercle
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const cx = px + Math.cos(a) * RC;
            const cz = ZP + Math.sin(a) * RC;
            const dx = b.x - cx;
            const dy = b.y - YP;
            const dz = b.z - cz;
            const d = Math.hypot(dx, dy, dz);
            if (d < RBAL + 0.02 && d > 0) {
              const nx = dx / d;
              const ny = dy / d;
              const nz = dz / d;
              const vn = b.vx * nx + b.vy * ny + b.vz * nz;
              if (vn < 0) {
                b.vx -= 1.6 * vn * nx;
                b.vy -= 1.6 * vn * ny;
                b.vz -= 1.6 * vn * nz;
                b.touche = true;
                o.son('clic');
              }
              b.x = cx + nx * (RBAL + 0.02);
              b.y = YP + ny * (RBAL + 0.02);
              b.z = cz + nz * (RBAL + 0.02);
            }
          }
          // panier marqué : passe le plan du cercle en descendant, à l'intérieur
          if (!b.marque && yAvant >= YP && b.y < YP && b.vy < 0 && Math.hypot(b.x - px, b.z - ZP) < RC - RBAL * 0.4) {
            b.marque = true;
            serie++;
            let pts = b.touche ? 2 : 3;
            if (enFeu) pts *= 2;
            const ecran = proj(px, YP, ZP);
            o.ajouter(pts, ecran.x, ecran.y - 60, b.touche ? `+${pts}` : `+${pts} PROPRE !`);
            o.son('bon');
            o.vibrer(30);
            o.confettis(ecran.x, ecran.y, b.touche ? 25 : 50, 0.8);
            if (!b.touche) o.onde(ecran.x, ecran.y, '#fff', 120);
            if (serie === 3) {
              o.feuArtifice(ecran.x, ecran.y);
              enFeu = true;
              o.annonce('🔥 EN FEU ! Points doublés');
            }
          }
          if (b.y < RBAL) {
            b.y = RBAL;
            b.vy = Math.abs(b.vy) * 0.6;
            b.vx *= 0.8;
            b.vz *= 0.8;
          }
        }
        b.t += dt;
        if (enFeu) {
          const e = proj(b.x, b.y, b.z);
          o.etincelles(e.x, e.y, Math.random() < 0.5 ? '#ff7b00' : '#ffd23f', 2, 150);
        }
        if (b.t > 2.4 || b.z < -0.5 || b.z > 7) {
          if (!b.marque) {
            serie = 0;
            if (enFeu) o.annonce('Fin de la série…', 900);
            enFeu = false;
          }
          nouveau();
        }
      },
      dessiner(g) {
        // Salle
        const mur = g.createLinearGradient(0, 0, 0, horizon + 300);
        mur.addColorStop(0, '#2b1f47');
        mur.addColorStop(1, '#55407f');
        g.fillStyle = mur;
        g.fillRect(0, 0, 1000, o.H);
        const sol0 = proj(0, 0, 9).y;
        const sol = g.createLinearGradient(0, sol0, 0, o.H);
        sol.addColorStop(0, '#b5753c');
        sol.addColorStop(1, '#e0a165');
        g.fillStyle = sol;
        g.fillRect(0, sol0, 1000, o.H - sol0);
        // Ligne des lancers francs
        const l1 = proj(-2, 0, 0);
        const l2 = proj(2, 0, 0);
        g.strokeStyle = 'rgba(255,255,255,0.7)';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(l1.x, l1.y);
        g.lineTo(l2.x, l2.y);
        g.stroke();
        const dessinerBallon = () => {
          if (!ballon) return;
          const b = ballon;
          const ombre = proj(b.x, 0, b.z);
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.beginPath();
          g.ellipse(ombre.x, ombre.y, RBAL * ombre.k, RBAL * ombre.k * 0.35, 0, 0, Math.PI * 2);
          g.fill();
          const e = proj(b.x, b.y, b.z);
          balle(g, e.x, e.y, RBAL * e.k, b.rot, enFeu);
        };
        // Panneau et poteau
        const pB = proj(px, 0, ZP + RC + 0.5);
        const pH = proj(px, 3.0, ZP + RC + 0.5);
        g.fillStyle = '#888';
        g.fillRect(pB.x - 10, pH.y, 20, pB.y - pH.y);
        const a = proj(px - 0.9, 4.0, ZP + RC + 0.15);
        const c = proj(px + 0.9, 2.9, ZP + RC + 0.15);
        g.fillStyle = 'rgba(255,255,255,0.92)';
        g.fillRect(a.x, a.y, c.x - a.x, c.y - a.y);
        g.strokeStyle = '#e63946';
        g.lineWidth = 6;
        g.strokeRect(a.x + 4, a.y + 4, c.x - a.x - 8, c.y - a.y - 8);
        const ca = proj(px - 0.3, 3.5, ZP + RC + 0.15);
        const cc = proj(px + 0.3, 3.05, ZP + RC + 0.15);
        g.strokeRect(ca.x, ca.y, cc.x - ca.x, cc.y - ca.y);
        if (ballon && ballon.z > ZP) dessinerBallon();
        // Cercle et filet
        const centre = proj(px, YP, ZP);
        const rx = RC * centre.k;
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 3;
        for (let i = 0; i <= 8; i++) {
          const ang = Math.PI + (i / 8) * Math.PI;
          const x = centre.x + Math.cos(ang) * rx;
          g.beginPath();
          g.moveTo(x, centre.y);
          g.lineTo(centre.x + Math.cos(ang) * rx * 0.55, centre.y + rx * 1.3);
          g.stroke();
        }
        g.strokeStyle = '#ff7b00';
        g.lineWidth = 8;
        g.beginPath();
        g.ellipse(centre.x, centre.y, rx, rx * 0.28, 0, 0, Math.PI * 2);
        g.stroke();
        if (!ballon || ballon.z <= ZP) dessinerBallon();
        if (!ballon) {
          const e = proj(0, 1.25, 0);
          balle(g, e.x, e.y, RBAL * e.k, 0, enFeu);
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.font = 'bold 40px system-ui';
          g.textAlign = 'center';
          g.fillText('↑ Glisse vers le panier', 500, 1700);
        }
        if (enFeu) o.info('🔥 EN FEU ×2');
        else o.info(serie ? `Série : ${serie}` : '');
      },
    };
  },
});

function balle(g, x, y, r, rot, feu) {
  if (feu) {
    g.fillStyle = 'rgba(255,120,0,0.35)';
    g.beginPath();
    g.arc(x, y, r * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  const d = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  d.addColorStop(0, '#ffb066');
  d.addColorStop(1, '#c65d00');
  g.fillStyle = d;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3b1d00';
  g.lineWidth = Math.max(2, r * 0.07);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(-r, 0);
  g.lineTo(r, 0);
  g.moveTo(0, -r);
  g.lineTo(0, r);
  g.stroke();
  g.beginPath();
  g.arc(-r * 1.25, 0, r * 0.95, -0.9, 0.9);
  g.stroke();
  g.beginPath();
  g.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.9, Math.PI + 0.9);
  g.stroke();
  g.restore();
}
