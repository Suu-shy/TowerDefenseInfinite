import Ennemi from './Ennemi.js';

// Fille n°4 : l'éclaireur (à partir de la vague 6). Minuscule, très rapide, fragile : triangle jaune.
export default class Ennemi3 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 2.6, 9 * facteur, 7);
    this.recompense = Math.round(3 * facteur ** 0.15);
    this.degats = 1;
    this.angle = Math.atan2(cibleY - y, cibleX - x); // pointe vers la base
  }

  afficher() {
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    noStroke();
    fill(235, 220, 70);
    triangle(this.rayon * 1.4, 0, -this.rayon, -this.rayon, -this.rayon, this.rayon);
    pop();
    this.afficherBarreVie();
  }
}
