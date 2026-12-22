// Les salons : création par code, arrivée et retour des joueurs, hôte, lancement des jeux, tournoi de la soirée.
import { randomBytes } from 'node:crypto';
import { JEUX, LISTE_JEUX } from './jeux/index.js';
import { tirer } from './contenus/index.js';
import { texte } from './jeux/outils.js';

export const ECHELLE = Number(process.env.TABLEE_ECHELLE) || 1; // < 1 pour accélérer les minuteries (tests)
const MAX_JOUEURS = 20;
const MAX_SALONS = 200;
const ABSENCE_COURTE = 25_000; // un joueur coupé depuis moins longtemps est quand même inscrit au jeu suivant
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const COULEURS = [
  '#ff4f8b', '#ffd23f', '#3ad1e6', '#42d77d', '#a66cff', '#ff8c42', '#4f7cff', '#f25f5c', '#2ec4b6', '#e9c46a',
  '#c77dff', '#90be6d', '#f15bb5', '#00bbf9', '#fee440', '#9b5de5', '#06d6a0', '#ef476f', '#ffb4a2', '#8ecae6',
];
const EMOJIS = ['🦊', '🐻', '🐼', '🐸', '🐵', '🦁', '🐯', '🐷', '🐙', '🦄', '🐧', '🐔', '🦖', '🐳', '🦉', '🐝', '🍕', '🌮', '🍩', '🥑', '👽', '🤖', '👻', '🎃'];
const POINTS_RANG = [10, 8, 6, 5, 4, 3, 2];
const AMBIANCES = ['tout-public', 'potes', 'soiree'];

const jeton = () => randomBytes(12).toString('hex');

export class Salons {
  constructor() {
    this.parCode = new Map();
    this.creations = new Map(); // ip -> [horodatages]
    this.menage = setInterval(() => this.faireLeMenage(), 60_000);
    this.menage.unref();
  }

  compter() {
    let joueurs = 0;
    for (const s of this.parCode.values()) joueurs += s.nbConnectes();
    return { salons: this.parCode.size, joueurs };
  }

  codeLibre() {
    for (let essai = 0; essai < 200; essai++) {
      let c = '';
      for (let i = 0; i < 4; i++) c += LETTRES[Math.floor(Math.random() * LETTRES.length)];
      if (!this.parCode.has(c)) return c;
    }
    throw new Error('plus de code libre');
  }

  peutCreer(ip) {
    const maintenant = Date.now();
    const liste = (this.creations.get(ip) || []).filter((t) => maintenant - t < 3600_000);
    this.creations.set(ip, liste);
    if (liste.length >= 15) return false;
    liste.push(maintenant);
    return true;
  }

  connexion(ws, ip) {
    ws.ip = ip;
    ws.vivant = true;
    ws.jetons = 40; // limite de messages : 40 d'avance, +40 par seconde
    ws.dernierePluie = Date.now();
    ws.on('pong', () => (ws.vivant = true));
    ws.on('message', (donnees, binaire) => {
      const t = Date.now();
      ws.jetons = Math.min(80, ws.jetons + ((t - ws.dernierePluie) / 1000) * 40);
      ws.dernierePluie = t;
      if (ws.jetons < 1) return; // trop de messages : on ignore
      ws.jetons -= 1;
      if (binaire) return;
      let m;
      try {
        m = JSON.parse(donnees.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      try {
        this.recevoir(ws, m);
      } catch (e) {
        console.error('Erreur de traitement', m.t, e);
        envoyer(ws, { t: 'erreur', message: 'Oups, une erreur est survenue.' });
      }
    });
    ws.on('close', () => ws.salon?.deconnexion(ws));
    ws.on('error', () => {});
    envoyer(ws, { t: 'bonjour', h: Date.now() });
  }

  recevoir(ws, m) {
    if (m.t === 'ping') return envoyer(ws, { t: 'pong', h: Date.now(), e: m.e });
    if (m.t === 'creer') {
      if (ws.salon) ws.salon.deconnexion(ws, true);
      if (this.parCode.size >= MAX_SALONS) return envoyer(ws, { t: 'erreur', message: 'Trop de salons ouverts, réessaie dans un moment.' });
      if (!this.peutCreer(ws.ip)) return envoyer(ws, { t: 'erreur', message: 'Trop de salons créés depuis ce réseau, attends un peu.' });
      const code = this.codeLibre();
      const s = new Salon(code);
      this.parCode.set(code, s);
      s.arrivee(ws, m);
      return;
    }
    if (m.t === 'rejoindre' || m.t === 'ecran') {
      const code = texte(m.code, 4).toUpperCase();
      const s = this.parCode.get(code);
      if (!s) return envoyer(ws, { t: 'erreur', message: `Aucun salon « ${code} ». Vérifie le code.`, code: 'inconnu' });
      if (ws.salon && ws.salon !== s) ws.salon.deconnexion(ws, true);
      if (m.t === 'ecran') s.arriveeEcran(ws);
      else s.arrivee(ws, m);
      return;
    }
    if (!ws.salon) return envoyer(ws, { t: 'erreur', message: 'Rejoins d’abord un salon.', code: 'sans-salon' });
    ws.salon.recevoir(ws, m);
  }

  faireLeMenage() {
    const maintenant = Date.now();
    for (const [code, s] of this.parCode) {
      if (s.nbConnectes() === 0 && maintenant - s.derniereActivite > 20 * 60_000) s.fermer();
      else if (maintenant - s.creation > 24 * 3600_000) s.fermer('Ce salon a 24 heures : crée-en un nouveau.');
      if (s.ferme) this.parCode.delete(code);
    }
    for (const s of this.parCode.values()) {
      for (const ws of s.toutesLesConnexions()) {
        if (!ws.vivant) ws.terminate();
        else {
          ws.vivant = false;
          ws.ping();
        }
      }
    }
  }

  fermerTout() {
    for (const s of this.parCode.values()) s.fermer('Le serveur redémarre, reconnecte-toi dans un instant.');
  }
}

export function envoyer(ws, m) {
  if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m));
}

export class Salon {
  constructor(code) {
    this.code = code;
    this.creation = Date.now();
    this.derniereActivite = Date.now();
    this.joueurs = new Map();
    this.ecrans = new Set();
    this.hote = null;
    this.ambiance = 'tout-public';
    this.phase = 'salle'; // salle | jeu | resultats
    this.jeu = null;
    this.resultat = null;
    this.tournoi = new Map();
    this.nbJeux = 0;
    this.joues = [];
    this.vus = new Map(); // contenus déjà sortis dans la soirée, pour ne pas les reposer
    this.compteur = 0;
    this.aDiffuser = false;
    this.ferme = false;
  }

  nbConnectes() {
    let n = this.ecrans.size;
    for (const j of this.joueurs.values()) if (j.connecte) n++;
    return n;
  }

  *toutesLesConnexions() {
    for (const j of this.joueurs.values()) if (j.ws) yield j.ws;
    yield* this.ecrans;
  }

  infos(id) {
    const j = this.joueurs.get(id);
    return j ? { id: j.id, pseudo: j.pseudo, emoji: j.emoji, couleur: j.couleur } : { id, pseudo: '?', emoji: '❔', couleur: '#888' };
  }

  pseudoLibre(voulu, sauf) {
    const base = texte(voulu, 16) || 'Joueur';
    const pris = new Set([...this.joueurs.values()].filter((j) => j.id !== sauf).map((j) => j.pseudo.toLowerCase()));
    if (!pris.has(base.toLowerCase())) return base;
    for (let i = 2; ; i++) {
      const p = `${base.slice(0, 13)} ${i}`;
      if (!pris.has(p.toLowerCase())) return p;
    }
  }

  arrivee(ws, m) {
    this.derniereActivite = Date.now();
    // Retour d'un joueur connu (même appareil) : on reprend sa place.
    if (m.jeton) {
      for (const j of this.joueurs.values()) {
        if (j.jeton === m.jeton) {
          if (j.ws && j.ws !== ws) {
            envoyer(j.ws, { t: 'remplace' });
            j.ws.salon = null;
            j.ws.close();
          }
          j.ws = ws;
          j.connecte = true;
          j.parti = null;
          ws.salon = this;
          ws.joueur = j.id;
          envoyer(ws, { t: 'bienvenue', code: this.code, id: j.id, jeton: j.jeton });
          this.jeu?.inst.joueursChanges?.();
          this.diffuser();
          return;
        }
      }
    }
    if (this.joueurs.size >= MAX_JOUEURS) {
      // On fait de la place en retirant le plus ancien joueur parti, s'il y en a un.
      const parti = [...this.joueurs.values()].filter((j) => !j.connecte).sort((a, b) => a.parti - b.parti)[0];
      if (!parti) return envoyer(ws, { t: 'erreur', message: `Le salon est complet (${MAX_JOUEURS} joueurs).` });
      this.retirer(parti.id);
    }
    const id = 'j' + ++this.compteur;
    const prises = new Set([...this.joueurs.values()].map((j) => j.couleur));
    const couleur = COULEURS.find((c) => !prises.has(c)) || COULEURS[this.compteur % COULEURS.length];
    const j = {
      id,
      jeton: jeton(),
      pseudo: this.pseudoLibre(m.pseudo),
      emoji: EMOJIS.includes(m.emoji) ? m.emoji : EMOJIS[this.compteur % EMOJIS.length],
      couleur,
      ws,
      connecte: true,
      parti: null,
    };
    this.joueurs.set(id, j);
    if (!this.tournoi.has(id)) this.tournoi.set(id, 0);
    if (!this.hote || !this.joueurs.get(this.hote)?.connecte) this.hote = id;
    ws.salon = this;
    ws.joueur = id;
    envoyer(ws, { t: 'bienvenue', code: this.code, id, jeton: j.jeton });
    this.diffuser();
  }

  arriveeEcran(ws) {
    ws.salon = this;
    ws.joueur = null;
    ws.ecran = true;
    this.ecrans.add(ws);
    envoyer(ws, { t: 'bienvenue', code: this.code, id: null, ecran: true });
    this.diffuser();
  }

  deconnexion(ws, volontaire = false) {
    if (ws.ecran) {
      this.ecrans.delete(ws);
      ws.salon = null;
      return;
    }
    const j = this.joueurs.get(ws.joueur);
    ws.salon = null;
    if (!j || j.ws !== ws) return;
    j.ws = null;
    j.connecte = false;
    j.parti = Date.now();
    this.derniereActivite = Date.now();
    if (volontaire) this.retirer(j.id);
    else {
      // L'hôte coupé plus de 20 s : un autre joueur prend la main.
      setTimeout(() => {
        if (!j.connecte && this.hote === j.id) this.changerHote();
      }, 20_000).unref?.();
    }
    this.jeu?.inst.joueursChanges?.();
    this.diffuser();
  }

  retirer(id) {
    const j = this.joueurs.get(id);
    if (!j) return;
    if (j.ws) {
      j.ws.salon = null;
      envoyer(j.ws, { t: 'exclu' });
    }
    this.joueurs.delete(id);
    if (this.hote === id) this.changerHote();
    this.jeu?.inst.joueursChanges?.();
    this.diffuser();
  }

  changerHote() {
    const suivant = [...this.joueurs.values()].find((j) => j.connecte);
    this.hote = suivant ? suivant.id : null;
    this.diffuser();
  }

  recevoir(ws, m) {
    this.derniereActivite = Date.now();
    if (ws.ecran) {
      if (m.t === 'jeu' && this.jeu && this.jeu.inst.actionEcran) this.jeu.inst.actionEcran(m);
      return;
    }
    const id = ws.joueur;
    const estHote = id === this.hote;
    switch (m.t) {
      case 'quitter':
        return this.deconnexion(ws, true);
      case 'profil': {
        const j = this.joueurs.get(id);
        if (!j) return;
        if (m.pseudo) j.pseudo = this.pseudoLibre(m.pseudo, id);
        if (EMOJIS.includes(m.emoji)) j.emoji = m.emoji;
        return this.diffuser();
      }
      case 'ambiance':
        if (estHote && AMBIANCES.includes(m.valeur)) {
          this.ambiance = m.valeur;
          this.diffuser();
        }
        return;
      case 'lancer':
        if (estHote) this.lancer(String(m.jeu), m.options || {}, ws);
        return;
      case 'passer-intro':
        if (estHote && this.jeu && !this.jeu.demarre) this.demarrerJeu();
        return;
      case 'arreter':
        if (estHote && this.jeu) this.arreterJeu();
        return;
      case 'retour':
        if (estHote && this.phase === 'resultats') {
          this.phase = 'salle';
          this.resultat = null;
          this.diffuser();
        }
        return;
      case 'remettre-a-zero':
        if (estHote && this.phase === 'salle') {
          for (const k of this.tournoi.keys()) this.tournoi.set(k, 0);
          this.nbJeux = 0;
          this.joues = [];
          this.diffuser();
        }
        return;
      case 'exclure':
        if (estHote && m.id !== id) this.retirer(String(m.id));
        return;
      case 'donner-hote':
        if (estHote && this.joueurs.get(m.id)?.connecte) {
          this.hote = m.id;
          this.diffuser();
        }
        return;
      case 'jeu':
        if (this.jeu?.demarre && this.jeu.participants.includes(id)) this.jeu.inst.action(id, m, estHote);
        return;
      case 'flux':
        if (this.jeu?.demarre && this.jeu.participants.includes(id)) this.jeu.inst.flux?.(id, m);
        return;
    }
  }

  connectes() {
    return [...this.joueurs.values()].filter((j) => j.connecte).map((j) => j.id);
  }

  // Ceux qui sont là, et ceux dont le téléphone vient de décrocher (écran éteint, réseau) : ils ne ratent pas la manche.
  participantsPossibles() {
    const limite = Date.now() - ABSENCE_COURTE;
    return [...this.joueurs.values()].filter((j) => j.connecte || j.parti > limite).map((j) => j.id);
  }

  lancer(jeuId, options, ws) {
    if (this.phase === 'jeu') return;
    if (jeuId === 'surprise') {
      const n = this.connectes().length;
      const possibles = LISTE_JEUX.filter((d) => d.infos.min <= n && !d.infos.pasSurprise);
      const pasRecents = possibles.filter((d) => !this.joues.slice(-4).includes(d.infos.id));
      const choix = (pasRecents.length ? pasRecents : possibles)[Math.floor(Math.random() * (pasRecents.length || possibles.length))];
      if (!choix) return;
      jeuId = choix.infos.id;
    }
    const def = JEUX[jeuId];
    if (!def) return;
    const participants = this.participantsPossibles();
    if (this.connectes().length < def.infos.min) {
      return envoyer(ws, { t: 'erreur', message: `Il faut au moins ${def.infos.min} joueurs pour ${def.infos.nom}.` });
    }
    const salon = this;
    const minuteries = new Set();
    const ctx = {
      actif: true,
      participants,
      ambiance: this.ambiance,
      options: typeof options === 'object' ? options : {},
      infos: (id) => salon.infos(id),
      connecte: (id) => !!salon.joueurs.get(id)?.connecte,
      actifs: () => participants.filter((id) => salon.joueurs.get(id)?.connecte),
      estHote: (id) => id === salon.hote,
      maintenant: () => Date.now(),
      echelle: (ms) => ms * ECHELLE,
      tirer: (cle, n) => tirer(cle, salon.ambiance, n, salon.vus),
      apres(ms, fn) {
        const t = setTimeout(() => {
          minuteries.delete(t);
          if (ctx.actif) fn();
        }, ms * ECHELLE);
        minuteries.add(t);
        return t;
      },
      chaque(ms, fn) {
        const t = setInterval(() => ctx.actif && fn(), ms);
        minuteries.add(t);
        return t;
      },
      annuler(t) {
        if (t) {
          clearTimeout(t);
          clearInterval(t);
          minuteries.delete(t);
        }
      },
      maj: () => ctx.actif && salon.diffuser(),
      flux(m, ids) {
        if (!ctx.actif) return;
        const brut = JSON.stringify({ t: 'flux', ...m });
        for (const j of salon.joueurs.values()) if (j.ws && (!ids || ids.includes(j.id))) envoyer(j.ws, brut);
        if (!ids) for (const e of salon.ecrans) envoyer(e, brut);
      },
      fin: (scores, details) => ctx.actif && salon.finJeu(scores, details),
      toutArreter() {
        ctx.actif = false;
        for (const t of minuteries) {
          clearTimeout(t);
          clearInterval(t);
        }
        minuteries.clear();
      },
    };
    this.jeu = { def, ctx, inst: def.creer(ctx), participants, demarre: false, intro: Date.now() + 7000 * ECHELLE };
    this.phase = 'jeu';
    this.resultat = null;
    this.jeu.minuterieIntro = setTimeout(() => this.jeu && !this.jeu.demarre && this.demarrerJeu(), 7000 * ECHELLE);
    this.diffuser();
  }

  demarrerJeu() {
    clearTimeout(this.jeu.minuterieIntro);
    this.jeu.demarre = true;
    this.jeu.inst.demarrer();
    this.diffuser();
  }

  arreterJeu() {
    if (!this.jeu) return;
    clearTimeout(this.jeu.minuterieIntro);
    this.jeu.ctx.toutArreter();
    this.jeu.inst.arreter?.();
    this.jeu = null;
    this.phase = 'salle';
    this.diffuser();
  }

  finJeu(scores, details = null) {
    const jeu = this.jeu;
    if (!jeu) return;
    clearTimeout(jeu.minuterieIntro);
    jeu.ctx.toutArreter();
    const lignes = jeu.participants
      .filter((id) => this.joueurs.has(id))
      .map((id) => ({ id, score: Math.round(Number(scores.get ? scores.get(id) : scores[id]) || 0) }))
      .sort((a, b) => b.score - a.score);
    let rang = 0;
    lignes.forEach((l, i) => {
      if (i === 0 || l.score < lignes[i - 1].score) rang = i;
      l.rang = rang + 1;
      l.gain = POINTS_RANG[rang] ?? 1;
      this.tournoi.set(l.id, (this.tournoi.get(l.id) || 0) + l.gain);
    });
    this.nbJeux++;
    this.joues.push(jeu.def.infos.id);
    this.resultat = { jeu: jeu.def.infos.id, nom: jeu.def.infos.nom, emoji: jeu.def.infos.emoji, unite: jeu.def.infos.unite || 'pts', classement: lignes, details };
    this.jeu = null;
    this.phase = 'resultats';
    this.diffuser();
  }

  diffuser() {
    if (this.aDiffuser || this.ferme) return;
    this.aDiffuser = true;
    setImmediate(() => {
      this.aDiffuser = false;
      if (this.ferme) return;
      const base = this.etatCommun();
      for (const j of this.joueurs.values()) if (j.ws) envoyer(j.ws, this.etatPour(base, j.id));
      if (this.ecrans.size) {
        const brut = JSON.stringify(this.etatPour(base, null));
        for (const e of this.ecrans) envoyer(e, brut);
      }
    });
  }

  etatCommun() {
    return {
      code: this.code,
      hote: this.hote,
      ambiance: this.ambiance,
      phase: this.phase,
      nbJeux: this.nbJeux,
      joueurs: [...this.joueurs.values()].map((j) => ({
        id: j.id,
        pseudo: j.pseudo,
        emoji: j.emoji,
        couleur: j.couleur,
        connecte: j.connecte,
        points: this.tournoi.get(j.id) || 0,
      })),
      resultat: this.resultat,
    };
  }

  etatPour(base, id) {
    let jeu = null;
    if (this.jeu) {
      const participant = id !== null && this.jeu.participants.includes(id);
      let vue = null;
      if (this.jeu.demarre) {
        try {
          vue = this.jeu.inst.vue(participant ? id : null);
        } catch (e) {
          console.error('Erreur de vue', this.jeu.def.infos.id, e);
        }
      }
      jeu = {
        id: this.jeu.def.infos.id,
        demarre: this.jeu.demarre,
        intro: this.jeu.intro,
        participant,
        participants: this.jeu.participants,
        vue,
      };
    }
    return { t: 'etat', h: Date.now(), moi: id, ecran: id === null, salon: base, jeu };
  }

  fermer(message) {
    if (this.ferme) return;
    if (this.jeu) {
      this.jeu.ctx.toutArreter();
      clearTimeout(this.jeu.minuterieIntro);
    }
    for (const ws of this.toutesLesConnexions()) {
      if (message) envoyer(ws, { t: 'erreur', message, code: 'ferme' });
      ws.salon = null;
    }
    this.ferme = true;
  }
}
