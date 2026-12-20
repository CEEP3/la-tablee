// Le Mini-golf : six parcours (tout le monde joue les mêmes, dans le même ordre), lance-pierre pour frapper.
import { arcade, chocDisques, chocSegment, dessinerVisee, freiner, lancePierre } from './arcade.js';

const RB = 18;
const RT = 28; // trou

// Un parcours : contour (polygone), murs en plus, champignons, sable, eau, barre mobile.
export const TROUS = [
  {
    nom: 'La ligne droite',
    contour: [[300, 300], [700, 300], [700, 1600], [300, 1600]],
    depart: [500, 1450],
    trou: [500, 450],
    champis: [[500, 950, 50]],
  },
  {
    nom: 'Le virage',
    contour: [[150, 250], [850, 250], [850, 650], [450, 650], [450, 1600], [150, 1600]],
    depart: [300, 1450],
    trou: [720, 450],
    champis: [[300, 520, 40]],
  },
  {
    nom: 'Le zigzag',
    contour: [[200, 200], [800, 200], [800, 1650], [200, 1650]],
    murs: [[200, 700, 600, 700], [400, 1150, 800, 1150]],
    depart: [600, 1500],
    trou: [330, 360],
  },
  {
    nom: 'Le lac',
    contour: [[230, 200], [770, 200], [770, 1650], [230, 1650]],
    eau: [[230, 800, 560, 1000]],
    sable: [[620, 520, 110]],
    depart: [500, 1500],
    trou: [420, 380],
  },
  {
    nom: 'La barrière',
    contour: [[200, 250], [800, 250], [800, 1600], [200, 1600]],
    mobile: { y: 950, largeur: 260 },
    champis: [[330, 620, 40], [500, 560, 40], [670, 620, 40]],
    depart: [500, 1450],
    trou: [500, 380],
  },
  {
    nom: 'La diagonale',
    contour: [[100, 1600], [420, 1600], [420, 1050], [900, 560], [900, 200], [560, 200], [100, 700]],
    champis: [[560, 760, 45]],
    sable: [[280, 1000, 90]],
    depart: [260, 1480],
    trou: [760, 330],
  },
];

export const creer = arcade({
  emoji: '⛳',
  fond: '#2d6a4f',
  unite: 'points',
  partie(o) {
    const nb = Math.max(2, Math.round(3 * o.facteur));
    // Ordre des trous tiré avec la graine commune : tout le monde joue les mêmes.
    const ordre = TROUS.map((_, i) => i);
    for (let i = ordre.length - 1; i > 0; i--) {
      const j = Math.floor(o.hasard() * (i + 1));
      [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    }
    while (ordre.length < nb) ordre.push(...ordre);
    let n = 0;
    let t = null;
    let coups = 0;
    let tir = null;
    const b = { x: 0, y: 0, vx: 0, vy: 0, r: RB, sec: { x: 0, y: 0 }, dedans: false, chute: 0 };
    let segs = [];

    function charger() {
      t = TROUS[ordre[n]];
      coups = 0;
      segs = [];
      const c = t.contour;
      for (let i = 0; i < c.length; i++) {
        const a = c[i];
        const z = c[(i + 1) % c.length];
        segs.push([a[0], a[1], z[0], z[1]]);
      }
      for (const m of t.murs || []) segs.push(m);
      Object.assign(b, { x: t.depart[0], y: t.depart[1], vx: 0, vy: 0, dedans: false, chute: 0 });
      b.sec = { x: b.x, y: b.y };
      o.info(`Trou ${n + 1}/${nb} · ${t.nom} · coups : 0`);
      o.annonce(`Trou ${n + 1}`, 1000);
    }
    charger();

    const bouge = () => b.vx !== 0 || b.vy !== 0;
    const dansRect = (r) => b.x > r[0] && b.x < r[2] && b.y > r[1] && b.y < r[3];
    function barre() {
      const m = t.mobile;
      if (!m) return null;
      const x = 500 + Math.sin(o.t * 1.6) * (300 - m.largeur / 2 + 40);
      return [x - m.largeur / 2, m.y, x + m.largeur / 2, m.y];
    }

    function trouSuivant(points) {
      if (points > 0) o.ajouter(points, t.trou[0], t.trou[1] - 60);
      n++;
      if (n >= nb) return o.fini();
      setTimeout(charger, 900);
    }

    function physique(h) {
      if (b.dedans) return;
      b.x += b.vx * h;
      b.y += b.vy * h;
      for (const s of segs) if (chocSegment(b, s[0], s[1], s[2], s[3], 0.7, 6)) o.son('clic');
      const bm = barre();
      if (bm) chocSegment(b, bm[0], bm[1], bm[2], bm[3], 0.8, 14);
      for (const [x, y, r] of t.champis || []) if (chocDisques(b, { x, y, r, fixe: true, vx: 0, vy: 0 }, 1)) o.son('pop');
      const sable = (t.sable || []).some(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r);
      freiner(b, h, sable ? 1500 : 300, sable ? 1.5 : 0.25);
      // l'eau : retour à la dernière position sèche, un coup de pénalité
      if ((t.eau || []).some(dansRect)) {
        coups++;
        Object.assign(b, { x: b.sec.x, y: b.sec.y, vx: 0, vy: 0 });
        o.annonce('💦 Plouf ! +1 coup', 1100);
        o.etincelles(b.x, b.y, '#3a86ff', 20, 400);
        o.son('faux');
      }
      const d = Math.hypot(b.x - t.trou[0], b.y - t.trou[1]);
      const v = Math.hypot(b.vx, b.vy);
      if (d < RT - 4 && v < 1100) {
        b.dedans = true;
        b.vx = b.vy = 0;
        o.son('fin');
        o.vibrer([40, 30, 40]);
        const points = coups === 1 ? 800 : Math.max(0, (7 - coups) * 100);
        const mot = coups === 1 ? '⛳ TROU EN UN !' : coups === 2 ? 'Birdie !' : coups === 3 ? 'Bien joué !' : 'Dans le trou !';
        if (coups === 1) {
          o.feuArtifice(t.trou[0], t.trou[1], mot);
          o.pluie(150);
        } else {
          o.annonce(mot, 1400);
          o.confettis(t.trou[0], t.trou[1], coups <= 3 ? 60 : 25);
        }
        trouSuivant(points);
      } else if (d < RT + 30 && v < 500) {
        // la balle « tombe » vers le trou quand elle passe tout près, doucement
        b.vx += ((t.trou[0] - b.x) / d) * 900 * h;
        b.vy += ((t.trou[1] - b.y) / d) * 900 * h;
      }
    }

    return {
      bas(p) {
        if (bouge() || b.dedans) return;
        tir = { p, ...lancePierre(p, 360) };
      },
      bouge(p) {
        if (tir && tir.p.id === p.id) Object.assign(tir, lancePierre(p, 360));
      },
      haut(p) {
        if (!tir || tir.p.id !== p.id) return;
        const l = lancePierre(p, 360);
        tir = null;
        if (l.d < 20) return;
        b.sec = { x: b.x, y: b.y };
        const v = 120 + l.force * 1900;
        b.vx = l.nx * v;
        b.vy = l.ny * v;
        coups++;
        o.son('tir');
        o.info(`Trou ${n + 1}/${nb} · ${t.nom} · coups : ${coups}`);
      },
      etape(dt) {
        const avant = bouge();
        for (let i = 0; i < 6; i++) physique(dt / 6);
        if (avant && !bouge() && !b.dedans && coups >= 6) {
          o.annonce('Trop de coups : trou suivant', 1200);
          b.dedans = true;
          trouSuivant(0);
        }
      },
      dessiner(g) {
        g.fillStyle = '#1b4332';
        g.fillRect(0, 0, 1000, 1800);
        // gazon
        g.save();
        g.beginPath();
        t.contour.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fillStyle = '#52b788';
        g.fill();
        g.clip();
        g.fillStyle = 'rgba(255,255,255,0.06)';
        for (let y = 0; y < 1800; y += 120) g.fillRect(0, y, 1000, 60);
        g.restore();
        for (const r of t.eau || []) {
          g.fillStyle = '#3a86ff';
          g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
          g.fillStyle = 'rgba(255,255,255,0.3)';
          for (let x = r[0] + 30; x < r[2]; x += 80) g.fillRect(x, (r[1] + r[3]) / 2 + Math.sin(o.t * 2 + x) * 10, 40, 6);
        }
        for (const [x, y, r] of t.sable || []) {
          g.fillStyle = '#e9c46a';
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = '#7f5539';
        g.lineWidth = 18;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        for (const s of segs) {
          g.beginPath();
          g.moveTo(s[0], s[1]);
          g.lineTo(s[2], s[3]);
          g.stroke();
        }
        const bm = barre();
        if (bm) {
          g.strokeStyle = '#e63946';
          g.lineWidth = 26;
          g.beginPath();
          g.moveTo(bm[0], bm[1]);
          g.lineTo(bm[2], bm[3]);
          g.stroke();
        }
        for (const [x, y, r] of t.champis || []) {
          g.fillStyle = '#9d4edd';
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.3)';
          g.beginPath();
          g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
          g.fill();
        }
        // trou et drapeau
        g.fillStyle = '#111';
        g.beginPath();
        g.arc(t.trou[0], t.trou[1], RT, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#eee';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(t.trou[0], t.trou[1]);
        g.lineTo(t.trou[0], t.trou[1] - 150);
        g.stroke();
        g.fillStyle = '#e63946';
        g.beginPath();
        g.moveTo(t.trou[0], t.trou[1] - 150);
        g.lineTo(t.trou[0] + 80, t.trou[1] - 125 + Math.sin(o.t * 4) * 6);
        g.lineTo(t.trou[0], t.trou[1] - 100);
        g.fill();
        // balle
        if (!b.dedans) {
          g.fillStyle = 'rgba(0,0,0,0.3)';
          g.beginPath();
          g.arc(b.x + 4, b.y + 5, RB, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(b.x, b.y, RB, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = o.couleur;
          g.lineWidth = 4;
          g.stroke();
        }
        if (tir && tir.d > 20) dessinerVisee(g, b.x, b.y, tir.nx, tir.ny, tir.force);
        else if (!bouge() && !b.dedans && coups === 0) {
          g.fillStyle = 'rgba(255,255,255,0.9)';
          g.font = 'bold 36px system-ui';
          g.textAlign = 'center';
          g.fillText('Tire en arrière, puis relâche', 500, 1730);
        }
      },
    };
  },
});
