// Petite perspective « vue du joueur » pour les jeux de foire dessinés en 2D :
// u = gauche/droite, d = profondeur (0 = devant soi), z = hauteur. Renvoie le point à l'écran et l'échelle.
export function perspective({ yPres, yLoin, dLoin, recul = 500, ech = 1.4, cx = 500 }) {
  const fLoin = dLoin / (dLoin + recul);
  return (u, d, z = 0) => {
    const s = (recul / (d + recul)) * ech;
    const f = d / (d + recul);
    return { x: cx + u * s, y: yPres - (yPres - yLoin) * (f / fLoin) - z * s, s };
  };
}

// Polygone à partir de points { x, y } (sans remplir).
export function polygone(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
}

// Une sphère brillante (boule, bille) : ombre, dégradé, reflet.
export function sphere(g, x, y, r, couleur, ombre = true) {
  if (ombre) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(x + r * 0.15, y + r * 0.85, r * 0.95, r * 0.35, 0, 0, Math.PI * 2);
    g.fill();
  }
  const d = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  d.addColorStop(0, '#fff');
  d.addColorStop(0.3, couleur);
  d.addColorStop(1, '#111');
  g.fillStyle = d;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
