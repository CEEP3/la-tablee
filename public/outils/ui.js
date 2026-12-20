// Petits outils d'interface partagés par l'application et les jeux.
// Règle d'or : le texte venu des joueurs passe toujours par textContent (jamais innerHTML).

export function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, v);
  }
  for (const e of enfants.flat(Infinity)) {
    if (e === null || e === undefined || e === false) continue;
    n.append(e instanceof Node ? e : document.createTextNode(String(e)));
  }
  return n;
}

export function vider(n) {
  while (n.firstChild) n.firstChild.remove();
  return n;
}

// Reconstruit le contenu seulement quand la « clé » (phase, manche…) change. Renvoie true si reconstruit.
export function etape(racine, cle, construire) {
  if (racine.dataset.cle === cle) return false;
  racine.dataset.cle = cle;
  vider(racine);
  construire(racine);
  return true;
}

// Heure du serveur (réglée par l'application).
let decalage = 0;
export function reglerHorloge(d) {
  decalage = d;
}
export function maintenant() {
  return Date.now() + decalage;
}

// Compte à rebours : un élément avec data-fin (heure du serveur) se met à jour tout seul.
export function chrono(fin, options = {}) {
  const n = el('span', { class: 'chrono' + (options.grand ? ' grand' : ''), dataset: { fin: fin || '' } });
  majChrono(n);
  return n;
}
function majChrono(n) {
  const fin = Number(n.dataset.fin);
  if (!fin) {
    n.textContent = '';
    n.hidden = true;
    return;
  }
  n.hidden = false;
  const reste = Math.max(0, Math.ceil((fin - maintenant()) / 1000));
  n.textContent = reste >= 60 ? `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : `${reste}`;
  n.classList.toggle('urgent', reste <= 5);
}
setInterval(() => document.querySelectorAll('.chrono[data-fin]').forEach(majChrono), 200);

export function joueurBadge(j, options = {}) {
  if (!j) return el('span');
  return el(
    'span',
    { class: 'badge' + (options.petit ? ' petit' : ''), style: { '--c': j.couleur } },
    el('span', { class: 'badge-emoji' }, j.emoji),
    options.sansNom ? null : el('span', { class: 'badge-nom' }, j.pseudo),
  );
}

export function avatar(j, taille = 44) {
  return el('span', { class: 'avatar', style: { '--c': j?.couleur || '#888', width: taille + 'px', height: taille + 'px', fontSize: taille * 0.55 + 'px' } }, j?.emoji || '❔');
}

// Bandeau « 3 / 12 ont répondu ».
export function attente(n, total, texte = 'ont répondu') {
  return el('div', { class: 'attente' }, el('div', { class: 'barre' }, el('div', { style: { width: `${total ? (100 * n) / total : 0}%` } })), `${n} / ${total} ${texte}`);
}

// Classement compact à partir d'un objet { id: points }.
export function tableauScores(scores, joueur, options = {}) {
  const lignes = Object.entries(scores || {})
    .map(([id, p]) => ({ id, p }))
    .sort((a, b) => b.p - a.p)
    .slice(0, options.max || 50);
  return el(
    'ol',
    { class: 'scores' },
    lignes.map((l, i) => el('li', {}, el('span', { class: 'rang' }, `${i + 1}`), joueurBadge(joueur(l.id), { petit: true }), el('span', { class: 'pts' }, `${l.p}`))),
  );
}

export function boutonHote(api, texte, message, classe = '') {
  if (!api.hote) return null;
  return el('button', { class: 'btn ' + classe, onclick: () => api.envoyer(message) }, texte);
}

export function suivant(api, texte = 'Suivant ⏭') {
  return boutonHote(api, texte, { a: 'suivant' }, 'btn-discret');
}

export function titreManche(texte, num, total) {
  return el('div', { class: 'manche' }, el('span', {}, texte), num && total ? el('span', { class: 'manche-num' }, `${num} / ${total}`) : null);
}

export function toast(texte, duree = 2500) {
  const t = el('div', { class: 'toast' }, texte);
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('visible'));
  setTimeout(() => {
    t.classList.remove('visible');
    setTimeout(() => t.remove(), 400);
  }, duree);
}

export function vibrer(ms = 30) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* pas de vibration */
  }
}

export function formaterNombre(n) {
  return Number(n).toLocaleString('fr-FR');
}
