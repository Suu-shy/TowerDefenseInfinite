import Entite from './Entite.js';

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

  afficherBarreVie() {
    const largeur = this.rayon * 2;
    const haut = this.y - this.rayon - 9;
    noStroke();
    fill(60);
    rect(this.x - this.rayon, haut, largeur, 4);
    fill(this.#brulure > 0 ? color(255, 150, 60) : this.#ralenti > 0 ? color(110, 190, 255) : color(80, 220, 100)); // orange = brûle, bleu = ralenti
    rect(this.x - this.rayon, haut, largeur * (this.#pv / this.pvMax), 4);
    if (this.#marque > 0) {
      fill(255, 230, 120); // trait jaune sous la barre : cible marquée
      rect(this.x - this.rayon, haut + 5, largeur, 2);
    }
  }
}
