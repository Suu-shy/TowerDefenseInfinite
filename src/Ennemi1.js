import Ennemi from './Ennemi.js';

// Fille n°1 : petit et rapide, forme ronde.
// `facteur` = multiplicateur de vie qui augmente à chaque vague.
export default class Ennemi1 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.5, 18 * facteur, 9);
    this.recompense = Math.round(2 * facteur ** 0.15);
    this.degats = 1; // par seconde au contact de la base
  }

  afficher() {
    noStroke();
    fill(235, 80, 80);
    circle(this.x, this.y, this.rayon * 2);
    this.afficherBarreVie();
  }
}
