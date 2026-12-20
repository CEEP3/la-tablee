// Les circuits du Grand Prix, partagés par le serveur et les téléphones.
// Un circuit = une boucle de points de passage, lissée en courbe, avec une largeur de piste.
// Unités du monde : environ 1 unité = 1 pixel à l'échelle 1 ; un kart mesure 36 × 24.

export const TOURS = 3;
export const PAS = 10; // distance entre deux échantillons de la ligne centrale

function lac() {
  const facteurs = [1, 0.88, 1, 0.84, 0.97, 0.92, 1, 0.83, 1, 0.9, 0.98, 0.86];
  return facteurs.map((f, i) => {
    const a = (i / facteurs.length) * Math.PI * 2 - Math.PI / 2;
    return [1000 + Math.cos(a) * 760 * f, 1550 + Math.sin(a) * 1300 * f];
  });
}

export const CIRCUITS = [
  {
    id: 'boucle',
    nom: 'La Grande Boucle',
    resume: 'Facile : de grandes courbes dans la prairie.',
    largeur: 190,
    theme: { ciel: '#8fd3ff', sol: '#4a9d4f', sol2: '#3f8c45', piste: '#5a5d66', ligne: '#f4f4f4', bord1: '#e63946', bord2: '#f8f8f8', deco: ['🌳', '🌲', '🌼', '🪨'] },
    points: [
      [1000, 300], [1600, 380], [1780, 850], [1480, 1350], [1720, 1900], [1650, 2500],
      [1100, 2780], [500, 2620], [280, 2100], [620, 1580], [380, 1080], [380, 560],
    ],
  },
  {
    id: 'lacets',
    nom: 'Les Lacets du désert',
    resume: 'Moyen : des épingles à cheveux à négocier.',
    largeur: 170,
    tours: 2,
    theme: { ciel: '#ffd29a', sol: '#d8b26a', sol2: '#cda45c', piste: '#6b5a4a', ligne: '#fff3d6', bord1: '#d35400', bord2: '#fff3d6', deco: ['🌵', '🪨', '🦂', '🌵'] },
    points: [
      [300, 260], [1000, 200], [1650, 260], [1880, 560], [1600, 830], [900, 830], [600, 930], [520, 1070],
      [600, 1210], [900, 1310], [1500, 1310], [1840, 1520], [1840, 1850], [1500, 2060], [900, 2060], [600, 2160],
      [520, 2300], [600, 2440], [900, 2560], [1500, 2580], [1820, 2780], [1500, 3020], [500, 3020], [180, 2700],
      [150, 1600], [160, 650],
    ],
  },
  {
    id: 'lac',
    nom: 'Le Lac gelé',
    resume: 'Difficile : virages serrés autour du lac, ça glisse !',
    largeur: 175,
    glisse: true,
    theme: { ciel: '#c9def5', sol: '#e8f2fb', sol2: '#d6e7f6', piste: '#8aa3b8', ligne: '#ffffff', bord1: '#3a86ff', bord2: '#ffffff', deco: ['⛄', '🌲', '❄️', '🎄'] },
    points: lac(),
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

const cache = new Map();

export function construire(def) {
  if (cache.has(def.id)) return cache.get(def.id);
  const P = def.points;
  const n0 = P.length;
  const dense = [];
  for (let i = 0; i < n0; i++) {
    const p0 = P[(i - 1 + n0) % n0];
    const p1 = P[i];
    const p2 = P[(i + 1) % n0];
    const p3 = P[(i + 2) % n0];
    for (let s = 0; s < 40; s++) dense.push(catmull(p0, p1, p2, p3, s / 40));
  }
  // Rééchantillonnage à pas régulier le long de la boucle.
  const pts = [dense[0]];
  let besoin = PAS;
  for (let i = 0; i < dense.length; i++) {
    const [ax, ay] = dense[i];
    const [bx, by] = dense[(i + 1) % dense.length];
    const seg = Math.hypot(bx - ax, by - ay);
    let pos = 0;
    while (seg - pos >= besoin) {
      pos += besoin;
      const r = pos / seg;
      pts.push([ax + (bx - ax) * r, ay + (by - ay) * r]);
      besoin = PAS;
    }
    besoin -= seg - pos;
  }
  if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < PAS / 2) pts.pop();
  const n = pts.length;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const ang = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    x[i] = pts[i][0];
    y[i] = pts[i][1];
  }
  for (let i = 0; i < n; i++) {
    const s = (i + 1) % n;
    const p = (i - 1 + n) % n;
    ang[i] = Math.atan2(y[s] - y[p], x[s] - x[p]);
  }
  const L = def.largeur;
  const boites = [];
  for (const frac of [0.2, 0.5, 0.78]) {
    const k = Math.floor(frac * n);
    const nx = -Math.sin(ang[k]);
    const ny = Math.cos(ang[k]);
    for (const o of [-0.3, -0.1, 0.1, 0.3]) boites.push({ x: x[k] + nx * o * L, y: y[k] + ny * o * L, k });
  }
  const grille = [];
  for (let g = 0; g < 24; g++) {
    const rang = Math.floor(g / 3);
    const col = g % 3;
    const k = (n - 5 - rang * 6 + n) % n;
    const nx = -Math.sin(ang[k]);
    const ny = Math.cos(ang[k]);
    const o = (col - 1) * L * 0.28 + (rang % 2 ? 12 : -12);
    grille.push({ x: x[k] + nx * o, y: y[k] + ny * o, a: ang[k], k });
  }
  // Décor : des objets posés hors de la piste, toujours au même endroit.
  const deco = [];
  let graine = n * 7919;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i += 9) {
    for (const cote of [-1, 1]) {
      if (hasard() < 0.55) continue;
      const d = L / 2 + 60 + hasard() * 260;
      const nx = -Math.sin(ang[i]) * cote;
      const ny = Math.cos(ang[i]) * cote;
      const px = x[i] + nx * d;
      const py = y[i] + ny * d;
      // pas sur la piste (vérification grossière)
      let ok = true;
      for (let j = 0; j < n; j += 3) if (Math.hypot(x[j] - px, y[j] - py) < L / 2 + 40) ok = false;
      if (ok) deco.push({ x: px, y: py, e: def.theme.deco[Math.floor(hasard() * def.theme.deco.length)], t: 28 + hasard() * 22 });
    }
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, x[i]);
    maxX = Math.max(maxX, x[i]);
    minY = Math.min(minY, y[i]);
    maxY = Math.max(maxY, y[i]);
  }
  const c = {
    def,
    n,
    x,
    y,
    ang,
    largeur: L,
    tours: def.tours || TOURS,
    longueur: n * PAS,
    controles: [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4)],
    boites,
    grille,
    deco,
    cadre: { minX: minX - L, minY: minY - L, maxX: maxX + L, maxY: maxY + L },
  };
  cache.set(def.id, c);
  return c;
}

export function circuitParId(id) {
  return CIRCUITS.find((d) => d.id === id) || CIRCUITS[0];
}

// Échantillon de la ligne centrale le plus proche de (px, py). Avec « autour », on ne cherche que près de lui.
export function plusProche(c, px, py, autour = -1) {
  let meilleur = 0;
  let dmin = Infinity;
  if (autour >= 0) {
    for (let d = -40; d <= 40; d++) {
      const i = (autour + d + c.n) % c.n;
      const dd = (c.x[i] - px) ** 2 + (c.y[i] - py) ** 2;
      if (dd < dmin) {
        dmin = dd;
        meilleur = i;
      }
    }
    if (dmin < (c.largeur * 1.5) ** 2) return { i: meilleur, d: Math.sqrt(dmin) };
  }
  for (let i = 0; i < c.n; i += 2) {
    const dd = (c.x[i] - px) ** 2 + (c.y[i] - py) ** 2;
    if (dd < dmin) {
      dmin = dd;
      meilleur = i;
    }
  }
  return { i: meilleur, d: Math.sqrt(dmin) };
}
