// La physique du bowling (vue de dessus, en 2D) partagée par le Bowling et le Bowling chacun son tour,
// le décompte des points et le dessin de secours en 2D (téléphones sans 3D).
import { borner, chocDisques, freiner } from './arcade.js';

export const X1 = 250; // bords de la piste
export const X2 = 750;
export const RB = 40; // rayon de la boule (assez grosse pour ne pas passer entre deux quilles)
export const RQ = 24; // rayon d'une quille
export const YB = 1560; // position de départ de la boule
export const YFAUTE = 1440;
const RANGEES = [[0], [-55, 55], [-110, 0, 110], [-165, -55, 55, 165]];
const ORIGINES = RANGEES.flatMap((r, k) => r.map((dx) => ({ x: 500 + dx, y: 450 - k * 95 })));

export function totalBowling(lancers, n) {
  let s = 0;
  let i = 0;
  for (let f = 0; f < n && i < lancers.length; f++) {
    const a = lancers[i];
    const b = lancers[i + 1] ?? 0;
    const c = lancers[i + 2] ?? 0;
    if (a === 10) {
      s += 10 + b + c;
      i += 1;
    } else if (a + b === 10) {
      s += 10 + c;
      i += 2;
    } else {
      s += a + b;
      i += 2;
    }
  }
  return s;
}

// Symboles de la feuille de score, carreau par carreau (X = strike, / = spare, – = zéro).
export function marquesBowling(lancers, n) {
  const m = [];
  let i = 0;
  for (let f = 0; f < n && i < lancers.length; f++) {
    const c = [];
    if (f < n - 1) {
      if (lancers[i] === 10) {
        c.push('X');
        i++;
      } else {
        c.push(lancers[i] ? String(lancers[i]) : '–');
        if (i + 1 < lancers.length) c.push(lancers[i] + lancers[i + 1] === 10 ? '/' : lancers[i + 1] ? String(lancers[i + 1]) : '–');
        i += 2;
      }
    } else {
      let debout = 10;
      for (let k = 0; k < 3 && i < lancers.length; k++, i++) {
        const v = lancers[i];
        c.push(v === 10 && debout === 10 ? 'X' : v === debout && debout < 10 ? '/' : v ? String(v) : '–');
        debout -= v;
        if (debout <= 0) debout = 10;
      }
    }
    m.push(c);
  }
  return m;
}

export function nouvellesQuilles() {
  return ORIGINES.map((q, i) => ({ i, x: q.x, y: q.y, ox: q.x, oy: q.y, vx: 0, vy: 0, r: RQ, m: 1, tombee: false, ang: 0, cetteFois: false }));
}

// Avant la boule suivante : nouvelle rangée, ou seulement les quilles encore debout, remises droites.
export function remettreQuilles(quilles, touteLaRangee) {
  if (touteLaRangee) return nouvellesQuilles();
  return quilles.filter((q) => !q.tombee).map((q) => ({ ...q, x: q.ox, y: q.oy, vx: 0, vy: 0 }));
}

export function nouvelleBoule() {
  return { x: 500, y: YB, vx: 0, vy: 0, r: RB, m: 7, effet: 0, etat: 'pret', gouttiere: false, t: 0 };
}

// Un pas de physique. surChoc(q) à chaque choc boule-quille. Renvoie true quand le lancer est terminé.
export function pasBowling(b, quilles, dt, surChoc) {
  b.t += dt;
  const pas = 5;
  const h = dt / pas;
  for (let s = 0; s < pas; s++) {
    if (!b.gouttiere) {
      if (b.y < 1050) b.vx += b.effet * 700 * h; // la boule « mord » dans la deuxième moitié
      if (b.x < X1 || b.x > X2) {
        b.gouttiere = true;
        b.x = b.x < X1 ? X1 - 25 : X2 + 25;
        b.vx = 0;
      }
    }
    b.x += b.vx * h;
    b.y += b.vy * h;
    for (const q of quilles) {
      q.x += q.vx * h;
      q.y += q.vy * h;
      if (!b.gouttiere && chocDisques(b, q, 0.6)) surChoc?.(q);
    }
    for (let i = 0; i < quilles.length; i++) for (let j = i + 1; j < quilles.length; j++) chocDisques(quilles[i], quilles[j], 0.75);
    for (const q of quilles) {
      freiner(q, h, 260, 1.2);
      if (!q.tombee && (Math.hypot(q.x - q.ox, q.y - q.oy) > 12 || Math.hypot(q.vx, q.vy) > 80)) {
        q.tombee = true;
        q.cetteFois = true;
        q.ang = Math.atan2(q.vy, q.vx);
      }
    }
  }
  const calme = quilles.every((q) => Math.hypot(q.vx, q.vy) < 15);
  return (b.y < 60 && calme) || b.t > 5;
}

// Le geste du doigt → vitesse, direction et effet de la boule. Renvoie false si le geste est trop lent.
export function lancerBoule(b, p) {
  if (p.vy > -450) return false;
  const v = borner(-p.vy * 0.85, 650, 2300);
  const ang = borner(Math.atan2(p.vx, -p.vy), -0.22, 0.22);
  b.vx = v * Math.sin(ang);
  b.vy = -v * Math.cos(ang);
  // effet : différence entre la direction de la fin du geste et celle du geste entier
  const c = p.chemin;
  const milieu = c[Math.floor(c.length * 0.5)] || c[0];
  const debut = c[0];
  const dFin = Math.atan2(p.x - milieu.x, -(p.y - milieu.y) || -1);
  const dTout = Math.atan2(p.x - debut.x, -(p.y - debut.y) || -1);
  b.effet = borner((dFin - dTout) * 2.2, -1, 1);
  b.etat = 'roule';
  b.t = 0;
  return true;
}

// Vue du dessus (téléphones sans 3D).
export function dessinerPiste2D(g, b, quilles, H, couleur) {
  // Piste en bois
  const bois = g.createLinearGradient(X1, 0, X2, 0);
  bois.addColorStop(0, '#d9a066');
  bois.addColorStop(0.5, '#f0c48a');
  bois.addColorStop(1, '#d9a066');
  g.fillStyle = '#1a0f08';
  g.fillRect(0, 0, 1000, H);
  g.fillStyle = '#3a3a44';
  g.fillRect(X1 - 50, 100, 50, 1700);
  g.fillRect(X2, 100, 50, 1700);
  g.fillStyle = bois;
  g.fillRect(X1, 100, X2 - X1, 1700);
  g.strokeStyle = 'rgba(120,70,30,0.25)';
  g.lineWidth = 2;
  for (let x = X1 + 25; x < X2; x += 25) {
    g.beginPath();
    g.moveTo(x, 100);
    g.lineTo(x, 1800);
    g.stroke();
  }
  g.fillStyle = '#0b0705';
  g.fillRect(X1 - 50, 0, X2 - X1 + 100, 100);
  // Flèches et ligne de faute
  g.fillStyle = 'rgba(140,40,20,0.7)';
  for (let i = 0; i < 7; i++) {
    const x = X1 + 70 + i * 60;
    const y = 1180 - Math.abs(i - 3) * 30;
    g.beginPath();
    g.moveTo(x, y - 22);
    g.lineTo(x - 10, y + 10);
    g.lineTo(x + 10, y + 10);
    g.fill();
  }
  g.fillStyle = '#c0392b';
  g.fillRect(X1, YFAUTE, X2 - X1, 6);
  // Quilles
  for (const q of quilles) {
    g.save();
    g.translate(q.x, q.y);
    if (q.tombee) {
      g.rotate(q.ang);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.ellipse(4, 6, 40, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#eee';
      g.beginPath();
      g.ellipse(0, 0, 40, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d62828';
      g.fillRect(10, -14, 8, 28);
    } else {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.arc(5, 7, RQ, 0, Math.PI * 2);
      g.fill();
      const r = g.createRadialGradient(-6, -6, 2, 0, 0, RQ);
      r.addColorStop(0, '#fff');
      r.addColorStop(1, '#cfcfcf');
      g.fillStyle = r;
      g.beginPath();
      g.arc(0, 0, RQ, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#d62828';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, RQ - 7, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  // Boule
  if (b.y > -40) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.arc(b.x + 6, b.y + 8, RB, 0, Math.PI * 2);
    g.fill();
    const r = g.createRadialGradient(b.x - 12, b.y - 12, 4, b.x, b.y, RB);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.25, couleur);
    r.addColorStop(1, '#111');
    g.fillStyle = r;
    g.beginPath();
    g.arc(b.x, b.y, RB, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    for (const [dx, dy] of [[-8, -10], [8, -10], [0, 6]]) {
      g.beginPath();
      g.arc(b.x + dx, b.y + dy, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
}
