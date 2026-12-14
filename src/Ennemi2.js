import Ennemi from './Ennemi.js';

// Fille n°2 : gros, lent et résistant, forme carrée.
export default class Ennemi2 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.85, 60 * facteur, 14);
    this.recompense = Math.round(5 * facteur ** 0.15);
    this.degats = 2;
  }

  afficher() {
    noStroke();
    fill(240, 150, 50);
    rect(this.x - this.rayon, this.y - this.rayon, this.rayon * 2, this.rayon * 2);
    this.afficherBarreVie();
  }
}
