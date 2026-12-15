import Ennemi from './Ennemi.js';

// Mode Infini : deux ennemis qui n'existent nulle part ailleurs.
//   Régénérant : se soigne en continu (les tirs trop faibles ne servent à rien)
//   Fantôme    : devient intouchable par phases (les tirs qui arrivent pendant la phase sont perdus)

const DELAI_SOIN = 30; // frames entre deux soins
const PART_SOIN = 0.015; // part des PV max rendue à chaque soin (3 % par seconde)
const CYCLE_FANTOME = 180; // frames : 120 visibles, puis 60 en phase
const DEBUT_PHASE = 120;

export class Regenerant extends Ennemi {
  #age = 0;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.9, 90 * facteur, 14);
    this.recompense = Math.round(22 * facteur ** 0.15);
    this.degats = 3;
  }

  mettreAJour() {
    this.#age++;
    this.deplacer();
    if (this.#age % DELAI_SOIN === 0) this.soigner(this.pvMax * PART_SOIN);
  }

  afficher() {
    const pulse = 1 + 0.12 * Math.sin(this.#age * 0.15);
    noStroke();
    fill(60, 200, 110, 70);
    circle(this.x, this.y, this.rayon * 2.6 * pulse);
    fill(45, 150, 85);
    circle(this.x, this.y, this.rayon * 2);
    fill(210, 255, 220); // croix de soin
    rect(this.x - this.rayon * 0.2, this.y - this.rayon * 0.65, this.rayon * 0.4, this.rayon * 1.3);
    rect(this.x - this.rayon * 0.65, this.y - this.rayon * 0.2, this.rayon * 1.3, this.rayon * 0.4);
    this.afficherBarreVie();
  }
}

export class Fantome extends Ennemi {
  #age = 0;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.1, 70 * facteur, 12);
    this.recompense = Math.round(26 * facteur ** 0.15);
    this.degats = 3;
  }

  get enPhase() {
    return this.#age % CYCLE_FANTOME >= DEBUT_PHASE;
  }

  mettreAJour() {
    this.#age++;
    this.deplacer();
  }

  recevoirDegats(degats, ignoreArmure = false) {
    if (this.enPhase) return; // intouchable
    super.recevoirDegats(degats, ignoreArmure);
  }

  afficher() {
    const alpha = this.enPhase ? 70 : 230;
    noStroke();
    fill(200, 190, 255, alpha);
    circle(this.x, this.y - this.rayon * 0.2, this.rayon * 2);
    rect(this.x - this.rayon, this.y - this.rayon * 0.2, this.rayon * 2, this.rayon * 1.1);
    fill(40, 30, 80, alpha);
    circle(this.x - this.rayon * 0.35, this.y - this.rayon * 0.3, this.rayon * 0.4);
    circle(this.x + this.rayon * 0.35, this.y - this.rayon * 0.3, this.rayon * 0.4);
    if (!this.enPhase) this.afficherBarreVie();
  }
}
