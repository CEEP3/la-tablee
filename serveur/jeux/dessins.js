// Dessins venus des joueurs : on vérifie leur forme et on borne leur taille.
// Un dessin = { traits: [{ c: '#rrggbb', w: épaisseur, p: [x, y, x, y, …] }] }, coordonnées entières de 0 à 1000.
const COULEUR = /^#[0-9a-f]{6}$/i;

export function validerDessin(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.traits)) return null;
  const traits = [];
  let total = 0;
  for (const t of d.traits.slice(0, 800)) {
    if (!t || !Array.isArray(t.p)) continue;
    const p = [];
    for (const v of t.p.slice(0, 3000)) p.push(Math.max(0, Math.min(1000, Math.round(Number(v) || 0))));
    if (p.length % 2) p.pop();
    if (!p.length) continue;
    total += p.length;
    if (total > 40000) break;
    traits.push({ c: COULEUR.test(t.c) ? t.c.toLowerCase() : '#222222', w: Math.max(1, Math.min(80, Math.round(Number(t.w) || 8))), p });
  }
  return { traits };
}

// Envoie à un joueur les dessins qu'il demande (le client les garde ensuite en mémoire).
export function envoyerDessins(ctx, id, cles, source) {
  if (!Array.isArray(cles)) return;
  const d = {};
  for (const k of cles.slice(0, 60)) {
    const dessin = source(String(k));
    if (dessin) d[k] = dessin;
  }
  ctx.flux({ type: 'dessins', d }, [id]);
}
