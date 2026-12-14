import Ennemi from './Ennemi.js';

// Monde 1 : le blindé (à partir de la vague 12). Lent, costaud, ARMURÉ : chaque coup perd `armure` points
// (au moins 75 % du coup est retiré si le tir est faible). Les tirs puissants (Sniper) et les zones passent mieux.
export default class Ennemi4 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 12) {
    super(x, y, cibleX, cibleY, 1.0, 45 * facteur, 12);
    this.recompense = Math.round(6 * facteur ** 0.15);
    this.degats = 3;
    this.armure = 2 + 0.4 * numero; // vague 12 : 6,8 ; vague 40 : 18
  }

  afficher() {
    noStroke();
    fill(130, 140, 160);
    rect(this.x - this.rayon, this.y - this.rayon, this.rayon * 2, this.rayon * 2, 3);
    fill(60, 70, 90);
    rect(this.x - this.rayon * 0.55, this.y - this.rayon * 0.55, this.rayon * 1.1, this.rayon * 1.1);
    this.afficherBarreVie();
  }
}
