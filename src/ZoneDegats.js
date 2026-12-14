import Entite from './Entite.js';
import Ennemi from './Ennemi.js';

const DUREE = 240; // frames (4 s à vitesse x1)
const DELAI_TICK = 15; // frames entre deux ticks de dégâts
const DEGATS_FIXES = 4; // par tick
const POURCENT_PV = 0.01; // + 1 % des PV max de l'ennemi par tick (reste utile en fin de partie)

// Zone de dégâts temporaire (laissée par l'obus de la base) : brûle les ennemis qui restent dedans.
export default class ZoneDegats extends Entite {
  static RAYON = 90; // zone un peu plus large
  #age = 0; // [POO] Âge privé

  constructor(x, y) {
    super(x, y, 0, 0, ZoneDegats.RAYON);
  }

  mettreAJour(entites) {
    if (this.#age % DELAI_TICK === 0) {
      for (const entite of entites) {
        if (!(entite instanceof Ennemi) || entite.estMort) continue;
        if (dist(this.x, this.y, entite.x, entite.y) <= this.rayon + entite.rayon) {
          entite.recevoirDegats(DEGATS_FIXES + POURCENT_PV * entite.pvMax);
        }
      }
    }
    if (++this.#age >= DUREE) this.detruire();
  }

  afficher() {
    const vie = 1 - this.#age / DUREE;
    push();
    noStroke();
    fill(255, 140, 40, 30 + 60 * vie);
    circle(this.x, this.y, this.rayon * 2 * (1 + 0.04 * Math.sin(frameCount * 0.4)));
    noFill();
    stroke(255, 190, 80, 80 + 150 * vie);
    strokeWeight(2);
    circle(this.x, this.y, this.rayon * 2);
    pop();
  }
}
