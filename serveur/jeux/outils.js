// Petits outils partagés par les jeux côté serveur.

export function melanger(liste) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function hasard(liste) {
  return liste[Math.floor(Math.random() * liste.length)];
}

// Texte venu d'un joueur : chaîne propre, sans caractères de contrôle, longueur bornée.
export function texte(s, max = 80) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

// Pour comparer des réponses : minuscules, sans accents ni ponctuation.
export function normaliser(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Pour regrouper des réponses libres (« La Majorité ») : sans article au début ni pluriel simple.
export function racine(s) {
  let n = normaliser(s)
    .replace(/^(le|la|les|l|un|une|des|du|de la|de l|d|mon|ma|mes|son|sa|ses)\s+/, '')
    .trim();
  n = n
    .split(' ')
    .map((m) => (m.length > 3 && /[sx]$/.test(m) ? m.slice(0, -1) : m))
    .join(' ');
  return n;
}

// Distance d'édition (pour dire « presque ! » quand une réponse est à une lettre près).
export function distance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return m + n;
  let prec = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cour = [i];
    for (let j = 1; j <= n; j++) {
      cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prec = cour;
  }
  return prec[n];
}

// Points selon le rang dans une manche (meilleur d'abord), ex-aequo compris.
export function pointsParRang(lignes, cle, bareme = [100, 70, 50, 35, 25, 15], plusGrandMeilleur = true) {
  const tries = [...lignes].sort((a, b) => (plusGrandMeilleur ? b[cle] - a[cle] : a[cle] - b[cle]));
  let rang = 0;
  tries.forEach((l, i) => {
    if (i > 0 && l[cle] !== tries[i - 1][cle]) rang = i;
    l.rang = rang + 1;
    l.points = bareme[rang] ?? 10;
  });
  return tries;
}

// Ajoute des points dans une Map de scores.
export function ajouter(scores, id, points) {
  scores.set(id, (scores.get(id) || 0) + points);
}

// Gestion d'une phase minutée : nom, heure de fin (heure du serveur) et suite automatique.
export function minuteur(ctx, etat) {
  return function phase(nom, ms, suite) {
    ctx.annuler(etat.minuterie);
    etat.phase = nom;
    etat.fin = ms ? ctx.maintenant() + ctx.echelle(ms) : null;
    etat.minuterie = ms && suite ? ctx.apres(ms, suite) : null;
    ctx.maj();
  };
}

export function versObjet(map) {
  return Object.fromEntries(map);
}
