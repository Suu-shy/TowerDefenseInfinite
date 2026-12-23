import Entite from './Entite.js';

const DUREE_RALENTI = 90; // frames (1,5 s à vitesse x1)
const DELAI_ATTAQUE = 60; // frames entre deux coups sur la base (= 1 seconde à vitesse x1)

// Classe MÈRE des ennemis : avance en ligne droite vers la cible (la base),
// puis, au contact, reste collé à elle et la frappe toutes les secondes jusqu'à être tué.
export default class Ennemi extends Entite {
  #pv; // [POO] Points de vie privés
  #etat = 'MARCHE'; // [POO] Mini-FSM de l'ennemi : MARCHE -> ATTAQUE (une fois au contact de la base)
  #delaiAttaque = DELAI_ATTAQUE;
  #ralenti = 0; // frames de ralentissement restantes

  constructor(x, y, cibleX, cibleY, vitesse, pv, rayon) {
    const angle = Math.atan2(cibleY - y, cibleX - x);
    super(x, y, Math.cos(angle) * vitesse, Math.sin(angle) * vitesse, rayon);
    this.#pv = pv;
    this.pvMax = pv;
    this.recompense = 0; // argent gagné à la mort (défini par les filles)
    this.degats = 0; // dégâts infligés à la base à chaque coup (défini par les filles)
  }

  get pv() {
    return this.#pv;
  }

  ralentir() {
    this.#ralenti = DUREE_RALENTI;
  }

  // Ralenti : avance à 50 % de sa vitesse
  deplacer() {
    const facteur = this.#ralenti > 0 ? 0.5 : 1;
    if (this.#ralenti > 0) this.#ralenti--;
    this.x += this.vx * facteur;
    this.y += this.vy * facteur;
  }

  // [POO] Seul moyen de blesser un ennemi : méthode sécurisée
  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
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
    fill(this.#ralenti > 0 ? color(110, 190, 255) : color(80, 220, 100)); // bleu = ralenti
    rect(this.x - this.rayon, haut, largeur * (this.#pv / this.pvMax), 4);
  }
}
