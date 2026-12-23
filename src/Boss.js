import Ennemi from './Ennemi.js';

// Fille n°3 : le boss (toutes les 5 vagues). Énorme, lent, très résistant.
export default class Boss extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 5) {
    super(x, y, cibleX, cibleY, 0.55, 450 * facteur, 30);
    this.recompense = Math.round(40 * facteur ** 0.15);
    this.degats = 5;
    this.armure = 0.35 * numero; // vague 30 : 10,5
  }

  afficher() {
    noStroke();
    fill(150, 40, 70);
    circle(this.x, this.y, this.rayon * 2);
    fill(255, 90, 110);
    circle(this.x, this.y, this.rayon * 1.3);
    fill(25, 10, 20);
    circle(this.x, this.y, this.rayon * 0.6);
    this.afficherBarreVie();
  }
}
