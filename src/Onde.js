import Entite from './Entite.js';

const DUREE = 18; // frames d'affichage

// Onde de choc (tourelle Nova) : anneau qui s'élargit jusqu'à la portée puis s'efface.
export default class Onde extends Entite {
  #age = 0;

  constructor(x, y, portee, couleur) {
    super(x, y, 0, 0, 0);
    this.portee = portee;
    this.couleur = couleur;
  }

  // 0 -> 1 : avancement de l'onde (sert au rendu 3D)
  get progression() {
    return this.#age / DUREE;
  }

  mettreAJour() {
    if (++this.#age >= DUREE) this.detruire();
  }

  afficher() {
    const t = this.#age / DUREE;
    noFill();
    stroke(...this.couleur, 255 * (1 - t));
    strokeWeight(4 * (1 - t) + 1);
    circle(this.x, this.y, this.portee * 2 * (0.2 + 0.8 * t));
  }
}
