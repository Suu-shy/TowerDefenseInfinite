import Ennemi from './Ennemi.js';

// Boss FINAL du Monde 1 (vague 50) : immense, lent, très blindé. Quand il tombe, le monde est terminé.
export default class Titan extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.4, 700 * facteur, 46);
    this.recompense = 200;
    this.degats = 12;
    this.armure = 20;
  }

  afficher() {
    const pulse = 1 + 0.04 * Math.sin(frameCount * 0.1);
    noStroke();
    fill(70, 20, 50);
    circle(this.x, this.y, this.rayon * 2 * pulse);
    fill(150, 40, 70);
    circle(this.x, this.y, this.rayon * 1.6);
    fill(255, 215, 80);
    circle(this.x, this.y, this.rayon * 0.9);
    fill(25, 10, 20);
    circle(this.x, this.y, this.rayon * 0.4);
    stroke(255, 215, 80);
    strokeWeight(3);
    noFill();
    circle(this.x, this.y, this.rayon * 2.3);
    this.afficherBarreVie();
  }
}
