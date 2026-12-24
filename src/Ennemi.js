import Entite from './Entite.js';
import { sprite, halo, ombre, jauge, plat, poly, trait } from './Art.js';

const DUREE_RALENTI = 90; // frames (1,5 s à vitesse x1)
const DUREE_BRULURE = 120; // frames de brûlure (2 s à vitesse x1)
const DELAI_BRULURE = 20; // frames entre deux ticks de brûlure
const DUREE_MARQUE = 90; // frames pendant lesquelles une cible marquée subit des dégâts bonus
const BONUS_MARQUE = 1.2; // +20 % de dégâts subis
const DELAI_ATTAQUE = 60; // frames entre deux coups sur la base (= 1 seconde à vitesse x1)

// Classe MÈRE des ennemis : avance en ligne droite vers la cible (la base),
// puis, au contact, reste collé à elle et la frappe toutes les secondes jusqu'à être tué.
export default class Ennemi extends Entite {
  #pv; // [POO] Points de vie privés
  #etat = 'MARCHE'; // [POO] Mini-FSM de l'ennemi : MARCHE -> ATTAQUE (une fois au contact de la base)
  #delaiAttaque = DELAI_ATTAQUE;
  #ralenti = 0; // frames de ralentissement restantes
  #vitesseRalentie = 0.5; // multiplicateur de vitesse pendant le ralentissement (plus petit = plus fort)
  #marque = 0; // frames de marque restantes (Mode Infini : Canon)
  #brulure = 0; // frames de brûlure restantes (Monde 2)
  #degatsBrulure = 0; // dégâts par tick de brûlure
  #age = Math.floor(Math.random() * 600); // horloge d'animation (s'arrête avec le jeu)
  #eclair = -100; // dernier clignotement « touché »

  constructor(x, y, cibleX, cibleY, vitesse, pv, rayon) {
    const angle = Math.atan2(cibleY - y, cibleX - x);
    super(x, y, Math.cos(angle) * vitesse, Math.sin(angle) * vitesse, rayon);
    this.#pv = pv;
    this.pvMax = pv;
    this.recompense = 0; // argent gagné à la mort (défini par les filles)
    this.degats = 0; // dégâts infligés à la base à chaque coup (défini par les filles)
    this.armure = 0; // retire ce montant à CHAQUE coup reçu (min. 25 % du coup) : punit les tirs faibles
  }

  get pv() {
    return this.#pv;
  }

  // `vitesse` = part de la vitesse conservée (0,5 = ralenti de 50 %). Un ralentissement plus fort déjà actif n'est pas affaibli.
  ralentir(vitesse = 0.5) {
    if (this.#ralenti > 0 && vitesse > this.#vitesseRalentie) return;
    this.#vitesseRalentie = vitesse;
    this.#ralenti = DUREE_RALENTI;
  }

  // Marque : la cible subit +20 % de dégâts de toutes les sources pendant un instant
  marquer() {
    this.#marque = DUREE_MARQUE;
  }

  get estMarque() {
    return this.#marque > 0;
  }

  // Brûlure : dégâts sur la durée qui IGNORENT l'armure (se rafraîchit, ne s'empile pas)
  enflammer(degatsParTick) {
    this.#brulure = DUREE_BRULURE;
    this.#degatsBrulure = Math.max(this.#degatsBrulure, degatsParTick);
  }

  // Ralenti : avance à 50 % de sa vitesse
  deplacer() {
    this.#age++;
    const facteur = this.#ralenti > 0 ? this.#vitesseRalentie : 1;
    if (this.#ralenti > 0) this.#ralenti--;
    if (this.#marque > 0) this.#marque--;
    this.x += this.vx * facteur;
    this.y += this.vy * facteur;
    if (this.#brulure > 0) {
      this.#brulure--;
      if (this.#brulure % DELAI_BRULURE === 0) this.recevoirDegats(this.#degatsBrulure, true);
      if (this.#brulure === 0) this.#degatsBrulure = 0;
    }
  }

  // Soin (Régénérant du Mode Infini) : jamais au-delà des PV max
  soigner(montant) {
    if (this.estMort) return;
    this.#pv = Math.min(this.pvMax, this.#pv + montant);
  }

  // [POO] Seul moyen de blesser un ennemi : méthode sécurisée
  recevoirDegats(degats, ignoreArmure = false) {
    if (this.estMort || degats <= 0) return;
    if (this.#marque > 0) degats *= BONUS_MARQUE;
    if (this.armure > 0 && !ignoreArmure) degats = Math.max(degats * 0.25, degats - this.armure);
    this.#pv = Math.max(0, this.#pv - degats);
    if (this.#age - this.#eclair > 14) this.#eclair = this.#age;
    if (this.#pv === 0) this.detruire();
  }

  // Appelée à chaque frame où l'ennemi touche la base : il s'arrête puis frappe toutes les secondes
  attaquer(base) {
    if (this.#etat === 'MARCHE') {
      this.#etat = 'ATTAQUE';
      this.vx = 0;
      this.vy = 0;
    }
    this.#delaiAttaque--;
    if (this.#delaiAttaque > 0) return;
    base.recevoirDegats(this.degats);
    this.#delaiAttaque = DELAI_ATTAQUE;
  }

  // ---------- Affichage ----------
  // Les filles décrivent leur apparence : `peindre` (mis en cache), `animer` (par-dessus, à chaque image)
  get marge() {
    return 1.9; // demi-côté du dessin, en rayons
  }

  get flotte() {
    return false;
  }

  get rythme() {
    return 0.09; // vitesse de la marche (images par frame)
  }

  get opacite() {
    return 1;
  }

  get teinte() {
    return [255, 190, 90]; // couleur des éclats à la mort
  }

  get age() {
    return this.#age;
  }

  // Peint la créature centrée en (0, 0), tournée vers la droite ; `image` = 0..3 (marche)
  peindre() {}

  animer() {}

  afficher() {
    const ctx = drawingContext;
    const r = this.rayon;
    const t = this.#age;
    const bouge = this.vx !== 0 || this.vy !== 0;
    const image = Math.floor(t * this.rythme) & 3;
    const sens = this.x > 0 ? -1 : 1; // regarde vers la base (en 0, 0)
    let x = this.x;
    let y = this.y;
    if (this.#etat === 'ATTAQUE') {
      // coups de boutoir contre la base
      const d = Math.hypot(x, y) || 1;
      const elan = Math.max(0, Math.sin(t * 0.22)) * 4;
      x -= (x / d) * elan;
      y -= (y / d) * elan;
    }
    const hauteur = this.flotte ? 4 + Math.sin(t * 0.07) * 2.5 : bouge ? Math.abs(Math.sin(t * this.rythme * Math.PI * 0.5)) * r * 0.14 : 0;
    const ecrase = this.flotte ? 0 : [0.05, 0, -0.05, 0][image];
    ombre(ctx, x, y + r * 0.92, r * 1.15, r * 0.46, this.opacite);
    const blanc = t - this.#eclair < 5;
    sprite(ctx, this.constructor.name + ':' + Math.round(r) + ':' + image, r * this.marge, (c) => {
      c.scale(1 + ecrase, 1 - ecrase);
      this.peindre(c, Math.round(r), image);
    }, x, y - hauteur, {
      miroir: sens < 0,
      alpha: this.opacite,
      blanc,
    });
    this.animer(ctx, x, y - hauteur, r, sens);
    this.#afficherEtats(ctx, x, y - hauteur);
    this.afficherBarreVie(x, y - hauteur);
  }

  #afficherEtats(ctx, x, y) {
    const r = this.rayon;
    const t = this.#age;
    if (this.#ralenti > 0) {
      halo(ctx, x, y, r * 1.6, [70, 150, 255], 0.35);
      for (let k = -1; k <= 1; k++) {
        const cx = x + k * r * 0.65;
        const cy = y + r * 0.85 - Math.abs(k) * r * 0.2;
        plat(ctx, poly([[cx, cy - 6], [cx + 3.5, cy], [cx, cy + 3], [cx - 3.5, cy]]), '#bfe9ff', 1.2);
      }
    }
    if (this.#brulure > 0) {
      for (let k = 0; k < 3; k++) {
        const v = ((t * 0.05 + k / 3) % 1);
        const fx = x + Math.sin(k * 2.4 + t * 0.08) * r * 0.65;
        const fy = y + r * 0.2 - v * (r + 10);
        halo(ctx, fx, fy, (1 - v) * 9 + 2, [255, 120, 30], 0.95 - v * 0.6);
        halo(ctx, fx, fy, (1 - v) * 4, [255, 230, 120], 1 - v);
      }
    }
    if (this.#marque > 0) {
      const d = r + 5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        trait(ctx, [[x + sx * d, y + sy * (d - 6)], [x + sx * d, y + sy * d], [x + sx * (d - 6), y + sy * d]], '#ffe35a', 2, 1);
      }
    }
  }

  // Visible seulement quand la créature est blessée ; un petit bouclier signale l'armure
  afficherBarreVie(x = this.x, y = this.y) {
    if (this.#pv >= this.pvMax || this.opacite < 1) return;
    const ctx = drawingContext;
    const gros = this.rayon >= 26;
    const l = Math.max(18, this.rayon * 1.7);
    const h = gros ? 6 : 3.5;
    const haut = y - this.rayon - (gros ? 17 : 10);
    const part = this.#pv / this.pvMax;
    jauge(ctx, x - l / 2, haut, l, h, part, part > 0.5 ? '#7be86a' : part > 0.25 ? '#ffd23f' : '#ff5466');
    if (this.armure > 0) {
      const bx = x - l / 2 - 5;
      const by = haut + h / 2;
      plat(ctx, poly([[bx - 3.5, by - 3.5], [bx + 3.5, by - 3.5], [bx + 3, by + 1], [bx, by + 4.5], [bx - 3, by + 1]]), '#c8d2e8', 1.2);
    }
  }
}
