// Le Roule-boule : on fait rouler une boule sur une rampe ; elle saute sur la bosse et retombe dans les anneaux.
// Plus l'anneau est petit (et haut), plus il rapporte ; les deux trous des coins valent 100.
import { arcade, borner } from './arcade.js';
import { perspective, polygone, sphere } from './perspective.js';

const R = 28; // rayon de la boule
const LARGE = 230; // demi-largeur de la piste
const BOSSE = 700; // début du saut
const PLANCHE = 720; // début de la planche aux anneaux
const FOND = 1000;
const CENTRE = 890;
const ANNEAUX = [
  { r: 40, pts: 50, couleur: '#ffd23f' },
  { r: 82, pts: 40, couleur: '#ff4d8d' },
  { r: 126, pts: 30, couleur: '#3ad1e6' },
  { r: 170, pts: 20, couleur: '#7bf1a8' },
];
const COINS = [-180, 180].map((u) => ({ u, d: 975, r: 34 }));
const P = perspective({ yPres: 1660, yLoin: 640, dLoin: FOND, recul: 950, ech: 1.55 });
const zPlanche = (d) => (d < PLANCHE ? 0 : (d - PLANCHE) * 0.8);

export const creer = arcade({
  emoji: '🎳',
  fond: '#140b24',
  unite: 'points',
  partie(o) {
    const N = Math.max(1, Math.round(2 * o.facteur));
    const PAR = 9;
    let manche = 0;
    let reste = PAR;
    const b = { u: 0, d: 0, z: 0, vu: 0, vd: 0, vz: 0, etat: 'pret', t: 0, pts: 0 };
    let doigt = null;
    let allume = null; // anneau qui clignote après un bon lancer
    const info = () => o.info(`Manche ${manche + 1}/${N} · boules : ${reste}`);
    info();

    function suivante() {
      if (reste <= 0) {
        manche++;
        if (manche >= N) return o.fini();
        reste = PAR;
        o.annonce(`Manche ${manche + 1} !`, 1000);
      }
      Object.assign(b, { u: 0, d: 0, z: 0, vu: 0, vd: 0, vz: 0, etat: 'pret', t: 0 });
      info();
    }

    function retombe() {
      // Dans quel trou la boule est-elle tombée ?
      let pts = 10;
      let ou = null;
      const coin = COINS.find((c) => Math.hypot(b.u - c.u, b.d - c.d) < c.r + 6);
      if (coin) {
        pts = 100;
        ou = coin;
      } else {
        const dist = Math.hypot(b.u, b.d - CENTRE);
        const a = ANNEAUX.find((x) => dist < x.r);
        if (a) {
          pts = a.pts;
          ou = a;
        }
      }
      b.etat = 'tombe';
      b.t = 0;
      b.pts = pts;
      allume = { ou, t: 1.2 };
      const e = P(b.u, b.d, zPlanche(b.d));
      o.ajouter(pts, e.x, e.y - 60);
      if (pts === 100) o.feuArtifice(e.x, e.y, '💯 DANS LE COIN !');
      else if (pts === 50) {
        o.confettis(e.x, e.y, 60);
        o.onde(e.x, e.y, '#ffd23f', 160);
        o.son('bon');
        o.vibrer(30);
      } else if (pts >= 30) {
        o.etincelles(e.x, e.y, a_couleur(pts), 16, 500);
        o.son('pop');
      } else o.son('clic');
    }
    const a_couleur = (pts) => ANNEAUX.find((a) => a.pts === pts)?.couleur || '#fff';

    function etape(dt) {
      if (allume) allume.t -= dt;
      if (b.etat === 'roule') {
        b.vd -= 520 * dt;
        b.d += b.vd * dt;
        b.u += b.vu * dt;
        if (Math.abs(b.u) > LARGE - R) {
          b.u = Math.sign(b.u) * (LARGE - R);
          b.vu *= -0.6;
          o.son('clic');
        }
        if (b.d >= BOSSE) {
          b.etat = 'vol';
          b.vz = b.vd * 1.1;
          o.son('tic');
        } else if (b.vd <= 0) {
          b.etat = 'retour';
          o.flotter('Trop court…', 500, 1300, '#ff9f9f');
          o.son('faux');
        }
      } else if (b.etat === 'retour') {
        b.vd -= 520 * dt;
        b.d += b.vd * dt;
        if (b.d <= 0) {
          reste--;
          suivante();
        }
      } else if (b.etat === 'vol') {
        b.d += b.vd * dt;
        b.u += b.vu * dt;
        b.vz -= 3400 * dt;
        b.z += b.vz * dt;
        if (Math.abs(b.u) > LARGE - R) {
          b.u = Math.sign(b.u) * (LARGE - R);
          b.vu *= -0.5;
        }
        if (b.d > FOND - R) {
          // la vitre du fond : la boule rebondit et redescend
          b.d = FOND - R;
          b.vd = -Math.abs(b.vd) * 0.25;
          o.son('clic');
        }
        if (b.d > PLANCHE && b.z <= zPlanche(b.d) && b.vz < 0) retombe();
      } else if (b.etat === 'tombe') {
        b.t += dt;
        if (b.t > 0.55) {
          reste--;
          suivante();
        }
      }
    }

    function dessiner(g) {
      const t = performance.now() / 1000;
      // Salle et meuble
      const f = g.createLinearGradient(0, 0, 0, 1800);
      f.addColorStop(0, '#2a1250');
      f.addColorStop(1, '#0c0618');
      g.fillStyle = f;
      g.fillRect(0, 0, 1000, 1800);
      // Fronton lumineux
      const h1 = P(-LARGE - 40, FOND, 330);
      const h2 = P(LARGE + 40, FOND, 330);
      const bas = P(0, FOND, zPlanche(FOND));
      g.fillStyle = '#1b0f36';
      g.fillRect(h1.x, 170, h2.x - h1.x, bas.y - 170);
      const fr = g.createLinearGradient(h1.x, 0, h2.x, 0);
      fr.addColorStop(0, '#f72585');
      fr.addColorStop(0.5, '#7209b7');
      fr.addColorStop(1, '#3a0ca3');
      g.fillStyle = fr;
      g.fillRect(h1.x, 170, h2.x - h1.x, 190);
      g.font = '900 78px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 8;
      g.strokeStyle = '#ffd23f';
      g.strokeText('ROULE-BOULE', 500, 268);
      g.fillStyle = '#fff';
      g.fillText('ROULE-BOULE', 500, 268);
      for (let i = 0; i < 16; i++) {
        const on = Math.floor(t * 8 + i) % 4 === 0;
        g.fillStyle = on ? '#fff6b0' : '#6b4a00';
        g.beginPath();
        g.arc(h1.x + 18 + (i * (h2.x - h1.x - 36)) / 15, 186, 8, 0, Math.PI * 2);
        g.arc(h1.x + 18 + (i * (h2.x - h1.x - 36)) / 15, 344, 8, 0, Math.PI * 2);
        g.fill();
      }
      // Bords en bois
      for (const s of [-1, 1]) {
        const a = P(s * LARGE, 0);
        const c = P(s * LARGE, FOND, zPlanche(FOND));
        const ext = P(s * (LARGE + 70), 0, 60);
        const ext2 = P(s * (LARGE + 70), FOND, zPlanche(FOND) + 60);
        const bois = g.createLinearGradient(a.x, 0, ext.x, 0);
        bois.addColorStop(0, '#5a3418');
        bois.addColorStop(1, '#b8743a');
        g.fillStyle = bois;
        polygone(g, [a, c, ext2, ext]);
        g.fill();
        g.strokeStyle = s < 0 ? '#ff4d8d' : '#3ad1e6';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(ext.x, ext.y);
        g.lineTo(ext2.x, ext2.y);
        g.stroke();
      }
      // Piste en bois clair avec ses lattes
      const pc = [P(-LARGE, 0), P(LARGE, 0), P(LARGE, PLANCHE), P(-LARGE, PLANCHE)];
      const pi = g.createLinearGradient(0, pc[0].y, 0, pc[2].y);
      pi.addColorStop(0, '#f0c48a');
      pi.addColorStop(1, '#a8703a');
      g.fillStyle = pi;
      polygone(g, pc);
      g.fill();
      g.strokeStyle = 'rgba(90,50,20,0.25)';
      g.lineWidth = 2;
      for (let u = -LARGE + 46; u < LARGE; u += 46) {
        const p1 = P(u, 0);
        const p2 = P(u, PLANCHE);
        g.beginPath();
        g.moveTo(p1.x, p1.y);
        g.lineTo(p2.x, p2.y);
        g.stroke();
      }
      // Bosse
      g.fillStyle = '#ffd23f';
      polygone(g, [P(-LARGE, BOSSE), P(LARGE, BOSSE), P(LARGE, PLANCHE, 6), P(-LARGE, PLANCHE, 6)]);
      g.fill();
      // Planche aux anneaux (inclinée)
      const pl = [P(-LARGE, PLANCHE), P(LARGE, PLANCHE), P(LARGE, FOND, zPlanche(FOND)), P(-LARGE, FOND, zPlanche(FOND))];
      g.fillStyle = '#10204a';
      polygone(g, pl);
      g.fill();
      const cercle = (u0, d0, r) => {
        const pts = [];
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          const u = u0 + Math.cos(a) * r;
          const d = d0 + Math.sin(a) * r;
          pts.push(P(u, d, zPlanche(d)));
        }
        polygone(g, pts);
      };
      for (let i = ANNEAUX.length - 1; i >= 0; i--) {
        const a = ANNEAUX[i];
        const lum = allume && allume.t > 0 && allume.ou === a && Math.sin(t * 30) > 0;
        cercle(0, CENTRE, a.r);
        g.fillStyle = lum ? '#fff' : a.couleur;
        g.fill();
        cercle(0, CENTRE, a.r - 10);
        g.fillStyle = i ? '#0b1533' : '#05070f';
        g.fill();
      }
      g.font = '900 26px system-ui';
      for (const a of ANNEAUX) {
        const e = P(0, CENTRE - a.r + 22, zPlanche(CENTRE - a.r + 22));
        g.fillStyle = a.couleur;
        g.fillText(a.pts, e.x, e.y);
      }
      g.fillStyle = '#fff';
      for (const c of COINS) {
        const lum = allume && allume.t > 0 && allume.ou === c && Math.sin(t * 30) > 0;
        cercle(c.u, c.d, c.r + 8);
        g.fillStyle = lum ? '#fff' : '#ffd23f';
        g.fill();
        cercle(c.u, c.d, c.r);
        g.fillStyle = '#05070f';
        g.fill();
        const e = P(c.u, c.d - c.r - 22, zPlanche(c.d - c.r - 22));
        g.fillStyle = '#ffd23f';
        g.fillText('100', e.x, e.y);
      }
      // Boule
      if (b.etat !== 'tombe' || b.t < 0.3) {
        const sol = Math.max(0, zPlanche(b.d));
        const e = P(b.u, b.d, b.z + R);
        const om = P(b.u, b.d, sol);
        const k = b.etat === 'tombe' ? 1 - b.t / 0.3 : 1;
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath();
        g.ellipse(om.x, om.y, R * om.s, R * om.s * 0.35, 0, 0, Math.PI * 2);
        g.fill();
        sphere(g, e.x, e.y, Math.max(1, R * e.s * k), o.couleur, false);
      }
      // Boules qui attendent
      for (let i = 0; i < reste - (b.etat === 'pret' ? 1 : 0); i++) sphere(g, 70 + (i % 5) * 52, 1690 + Math.floor(i / 5) * 50, 22, o.couleur);
      if (b.etat === 'pret') {
        g.fillStyle = `rgba(255,255,255,${0.7 + 0.3 * Math.sin(t * 5)})`;
        g.font = 'bold 40px system-ui';
        g.fillText('↑ Glisse vers le haut pour lancer', 500, 1480);
        g.font = '28px system-ui';
        g.fillText('Plus vite = plus loin. Vise les petits anneaux !', 500, 1530);
      }
    }

    return {
      bas(p) {
        if (b.etat === 'pret') doigt = p.id;
      },
      bouge(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        b.u = borner((p.x - 500) / 1.55, -LARGE + R, LARGE - R);
      },
      haut(p) {
        if (p.id !== doigt || b.etat !== 'pret') return;
        doigt = null;
        if (p.vy > -350) return;
        const v = borner(-p.vy * 0.28, 300, 1750);
        const ang = borner(Math.atan2(p.vx, -p.vy), -0.3, 0.3);
        b.vd = v * Math.cos(ang);
        b.vu = v * Math.sin(ang) * 0.5;
        b.etat = 'roule';
        o.son('tir');
        o.vibrer(15);
      },
      etape,
      dessiner,
    };
  },
});
