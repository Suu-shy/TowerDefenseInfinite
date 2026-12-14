import Ennemi from './Ennemi.js';

// Monde 2 : seulement deux ennemis de base, un boss et un boss final.

// Le rampant : petit, rapide, losange rouge sombre.
export class Rampant extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.35, 26 * facteur, 10);
    this.recompense = Math.round(3 * facteur ** 0.15);
    this.degats = 2;
  }

  afficher() {
    push();
    translate(this.x, this.y);
    rotate(Math.PI / 4);
    noStroke();
    fill(200, 50, 40);
    rect(-this.rayon * 0.75, -this.rayon * 0.75, this.rayon * 1.5, this.rayon * 1.5);
    pop();
    this.afficherBarreVie();
  }
}

// Le colosse : lent, énorme, armuré. La brûlure ignore son armure.
export class Colosse extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 1) {
    super(x, y, cibleX, cibleY, 0.7, 130 * facteur, 18);
    this.recompense = Math.round(8 * facteur ** 0.15);
    this.degats = 5;
    this.armure = 3 + 0.35 * numero;
  }

  afficher() {
    noStroke();
    fill(85, 80, 85);
    beginShape();
    for (let i = 0; i < 6; i++) vertex(this.x + Math.cos((i * Math.PI) / 3) * this.rayon, this.y + Math.sin((i * Math.PI) / 3) * this.rayon);
    endShape(CLOSE);
    fill(255, 120 + 60 * Math.sin(frameCount * 0.1), 30);
    circle(this.x, this.y, this.rayon * 0.9);
    this.afficherBarreVie();
  }
}

// Le golem de magma : boss toutes les 5 vagues.
export class Golem extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 5) {
    super(x, y, cibleX, cibleY, 0.5, 600 * facteur, 30);
    this.recompense = Math.round(50 * facteur ** 0.15);
    this.degats = 9;
    this.armure = 1 + 0.4 * numero; // vague 5 : 3 ; vague 25 : 11
  }

  afficher() {
    noStroke();
    fill(60, 45, 45);
    circle(this.x, this.y, this.rayon * 2);
    fill(255, 100, 30);
    circle(this.x, this.y, this.rayon * 1.2);
    fill(255, 220, 120);
    circle(this.x, this.y, this.rayon * 0.5);
    this.afficherBarreVie();
  }
}

// Boss FINAL du Monde 2 : le Cœur du Volcan.
export class CoeurVolcan extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.35, 550 * facteur, 48);
    this.recompense = 300;
    this.degats = 14;
    this.armure = 12;
  }

  afficher() {
    const pulse = 1 + 0.06 * Math.sin(frameCount * 0.12);
    noStroke();
    fill(255, 90, 30, 90);
    circle(this.x, this.y, this.rayon * 2.8 * pulse);
    fill(60, 30, 30);
    circle(this.x, this.y, this.rayon * 2);
    fill(255, 100, 30);
    circle(this.x, this.y, this.rayon * 1.4 * pulse);
    fill(255, 230, 140);
    circle(this.x, this.y, this.rayon * 0.7);
    this.afficherBarreVie();
  }
}
