// Les Tirs au but : on glisse sur le ballon vers le but. Direction = côté, vitesse = hauteur, courbe = effet.
// Le gardien plonge, et retient de quel côté on tire le plus souvent.
import { arcade, borner, emoji } from './arcade.js';

const GX1 = 140; // poteaux (à l'écran)
const GX2 = 860;
const GY1 = 430; // barre
const GY2 = 900; // ligne de but
const BX = 500;
const BY = 1500;

export const creer = arcade({
  emoji: '⚽',
  fond: '#1b4332',
  unite: 'points',
  partie(o) {
    const N = Math.max(5, Math.round(8 * o.facteur));
    let tir = 0;
    let vol = null;
    let pause = 0;
    let cible = null;
    const habitude = { g: 1, d: 1 };
    const gardien = { x: 500, y: GY2 - 120, tx: 500, ty: GY2 - 120, plonge: 0, sens: 0 };
    let doigt = null;

    function nouvelleCible() {
      cible = o.hasard() < 0.75 ? { x: o.hasard() < 0.5 ? GX1 + 90 : GX2 - 90, y: GY1 + 80 + o.hasard() * 120, r: 62 } : null;
    }
    nouvelleCible();
    o.info(`Tir 1/${N}`);

    function arrivee() {
      const x = vol.x + vol.effet * 0.35;
    const y = vol.y;
      let texte = '';
      const dedans = x > GX1 + 12 && x < GX2 - 12 && y > GY1 + 12 && y < GY2;
      const poteau = !dedans && ((Math.abs(x - GX1) < 30 || Math.abs(x - GX2) < 30) && y > GY1 - 20 && y < GY2) || (Math.abs(y - GY1) < 26 && x > GX1 && x < GX2);
      // le gardien couvre un rectangle autour de lui
      const arret = dedans && Math.abs(x - gardien.x) < (gardien.plonge ? 150 : 95) && Math.abs(y - gardien.y) < (gardien.plonge ? 95 : 150);
      if (poteau) {
        texte = '🥅 Poteau !';
        o.son('clic');
      } else if (!dedans) {
        texte = 'À côté…';
        o.son('faux');
      } else if (arret) {
        texte = '🧤 Arrêté !';
        o.secousse(14);
        o.son('aie');
      } else {
        let pts = 100;
        if (cible && Math.hypot(x - cible.x, y - cible.y) < cible.r + 10) {
          pts += 50;
          texte = '🎯 LUCARNE !';
          o.feuArtifice(x, y);
          o.pluie(80);
        } else {
          texte = '⚽ BUUUT !';
          o.confettis(x, y, 60);
          o.secousse(10);
        }
        o.ajouter(pts, x, y - 60);
        o.son('bon');
        o.vibrer([40, 30, 40]);
      }
      o.annonce(texte, 1100);
      pause = 1.3;
    }

    return {
      bas(p) {
        if (!vol && pause <= 0 && Math.hypot(p.x - BX, p.y - BY) < 260) doigt = p.id;
      },
      haut(p) {
        if (p.id !== doigt || vol || pause > 0) return;
        doigt = null;
        const s = -p.vy;
        if (s < 400) return;
        const ang = borner(Math.atan2(p.vx, s), -0.75, 0.75);
        const x = 500 + Math.tan(ang) * 620;
        const y = GY2 + 40 - (s - 900) * 0.38;
        // courbe : écart entre la fin du geste et son ensemble
        const c = p.chemin;
        const m = c[Math.floor(c.length / 2)] || c[0];
        const a1 = Math.atan2(p.x - m.x, -(p.y - m.y) || -1);
        const a0 = Math.atan2(p.x - c[0].x, -(p.y - c[0].y) || -1);
        const effet = borner((a1 - a0) * 260, -220, 220);
        vol = { x0: BX, y0: BY, x, y, effet, t: 0 };
        if (x < 500) habitude.g++;
        else habitude.d++;
        // le gardien choisit : selon les habitudes du tireur, et de mieux en mieux
        const lucidite = Math.min(0.75, 0.3 + tir * 0.05);
        const versGauche = o.hasard() < (o.hasard() < lucidite ? (x < 500 ? 0.8 : 0.2) : habitude.g / (habitude.g + habitude.d));
        gardien.sens = versGauche ? -1 : 1;
        gardien.tx = 500 + gardien.sens * (150 + o.hasard() * 200);
        gardien.ty = GY2 - 120 - o.hasard() * 230;
        gardien.plonge = 0.01;
        o.son('tir');
      },
      etape(dt) {
        if (gardien.plonge) {
          gardien.plonge += dt;
          const k = Math.min(1, gardien.plonge / 0.45);
          gardien.x = 500 + (gardien.tx - 500) * k;
          gardien.y = GY2 - 120 + (gardien.ty - (GY2 - 120)) * k;
        }
        if (vol) {
          vol.t += dt / 0.55;
          if (vol.t >= 1) {
            vol.t = 1;
            arrivee();
            vol.fini = true;
          }
        }
        if (pause > 0) {
          pause -= dt;
          if (pause <= 0) {
            tir++;
            vol = null;
            Object.assign(gardien, { x: 500, y: GY2 - 120, plonge: 0 });
            if (tir >= N) return o.fini();
            nouvelleCible();
            o.info(`Tir ${tir + 1}/${N}`);
          }
        }
      },
      dessiner(g) {
        // tribunes et pelouse
        g.fillStyle = '#22223b';
        g.fillRect(0, 0, 1000, 380);
        for (let i = 0; i < 160; i++) {
          g.fillStyle = ['#e63946', '#f1faee', '#a8dadc', '#ffd23f', '#f4a261'][(i * 7) % 5];
          g.beginPath();
          g.arc((i % 20) * 50 + 25 + ((i / 20) % 2) * 12, 50 + Math.floor(i / 20) * 40 + Math.sin(o.t * 6 + i * 1.7) * 3, 13, 0, Math.PI * 2);
          g.fill();
        }
        for (let y = 380; y < 1800; y += 120) {
          g.fillStyle = (y / 120) % 2 ? '#2d6a4f' : '#40916c';
          g.fillRect(0, y, 1000, 120);
        }
        // filet
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(GX1, GY1, GX2 - GX1, GY2 - GY1);
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 2;
        for (let x = GX1; x <= GX2; x += 40) {
          g.beginPath();
          g.moveTo(x, GY1);
          g.lineTo(x, GY2);
          g.stroke();
        }
        for (let y = GY1; y <= GY2; y += 40) {
          g.beginPath();
          g.moveTo(GX1, y);
          g.lineTo(GX2, y);
          g.stroke();
        }
        if (cible) {
          g.strokeStyle = '#ffd23f';
          g.lineWidth = 10;
          g.beginPath();
          g.arc(cible.x, cible.y, cible.r, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = 'rgba(255,210,63,0.25)';
          g.fill();
        }
        g.strokeStyle = '#fff';
        g.lineWidth = 22;
        g.lineCap = 'square';
        g.beginPath();
        g.moveTo(GX1, GY2);
        g.lineTo(GX1, GY1);
        g.lineTo(GX2, GY1);
        g.lineTo(GX2, GY2);
        g.stroke();
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(0, GY2);
        g.lineTo(1000, GY2);
        g.stroke();
        // gardien
        g.save();
        g.translate(gardien.x, gardien.y);
        g.rotate(gardien.plonge ? gardien.sens * Math.min(1.2, gardien.plonge * 3) : 0);
        g.fillStyle = '#ff9f1c';
        g.fillRect(-55, -60, 110, 150);
        g.fillStyle = '#f4d3b5';
        g.beginPath();
        g.arc(0, -95, 40, 0, Math.PI * 2);
        g.fill();
        emoji(g, '🧤', -95, -50, 60);
        emoji(g, '🧤', 95, -50, 60);
        g.restore();
        // ballon
        let x = BX;
        let y = BY;
        let r = 60;
        if (vol) {
          const k = vol.t;
          x = vol.x0 + (vol.x + vol.effet * 0.35 - vol.x0) * k + Math.sin(k * Math.PI) * vol.effet;
          y = vol.y0 + (vol.y - vol.y0) * k - Math.sin(k * Math.PI) * 80;
          r = 60 - 30 * k;
        }
        if (!vol || !vol.fini || pause > 0) {
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.beginPath();
          g.ellipse(x, vol ? y + r : BY + 55, r, r * 0.3, 0, 0, Math.PI * 2);
          g.fill();
          emoji(g, '⚽', x, y, r * 2);
        }
        if (!vol && pause <= 0) {
          g.fillStyle = 'rgba(255,255,255,0.9)';
          g.font = 'bold 38px system-ui';
          g.textAlign = 'center';
          g.fillText('↑ Glisse sur le ballon vers le but', 500, 1700);
        }
      },
    };
  },
});
