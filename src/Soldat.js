import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Particule from './Particule.js';
import Qualite from './Qualite.js';

const VITESSE = 2.2;
const PV = 22;
const DELAI_COUP = 28; // frames entre deux coups donnés
const DELAI_BLESSURE = 30; // frames entre deux blessures reçues
const DEGATS_COUP = 3; // + 1,5 % des PV max de l'ennemi (reste utile en fin de partie)

// Petit soldat envoyé par la base améliorée : fonce sur l'ennemi le plus proche, le frappe et le ralentit.
// Les ennemis ne le visent pas, mais le blessent quand ils le touchent ; à 0 PV il meurt.
export default class Soldat extends Entite {
  #pv = PV; // [POO] PV privés : seule recevoirDegats() les modifie
  #coup = 0;
  #blessure = 0;

  constructor(x, y, baseX, baseY) {
    super(x, y, 0, 0, 7);
    this.pvMax = PV;
    this.baseX = baseX;
    this.baseY = baseY;
  }

  get pv() {
    return this.#pv;
  }

  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
    this.#pv = Math.max(0, this.#pv - degats);
    if (this.#pv === 0) this.detruire();
  }

  mettreAJour(entites) {
    let cible = null;
    let distanceMin = Infinity;
    let subis = 0;
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      const d = dist(this.x, this.y, e.x, e.y);
      if (d < distanceMin) {
        distanceMin = d;
        cible = e;
      }
      if (d <= this.rayon + e.rayon + 1) {
        e.ralentir(); // le soldat bloque le passage
        subis += e.degats * 2;
      }
    }
    // Retour vers la base quand il n'y a plus personne à frapper
    const but = cible ?? { x: this.baseX, y: this.baseY, rayon: 45 };
    const d = dist(this.x, this.y, but.x, but.y);
    if (d > this.rayon + but.rayon) {
      this.x += ((but.x - this.x) / d) * VITESSE;
      this.y += ((but.y - this.y) / d) * VITESSE;
      this.face = but.x >= this.x ? 1 : -1;
    }
    if (cible !== null && distanceMin <= this.rayon + cible.rayon + 1 && --this.#coup <= 0) {
      cible.recevoirDegats(DEGATS_COUP + 0.015 * cible.pvMax);
      this.#coup = DELAI_COUP;
    }
    if (subis > 0 && --this.#blessure <= 0) {
      this.recevoirDegats(subis);
      this.#blessure = DELAI_BLESSURE;
    }
    if (this.estMort) {
      const nb = Qualite.particules(6);
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2;
        entites.push(new Particule(this.x, this.y, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 16, [240, 240, 240]));
      }
    }
  }

  // Bonhomme filaire : tête, corps, bras et jambes qui s'agitent
  afficher() {
    const pas = Math.sin(frameCount * 0.5 + this.baseX + this.x) * 4;
    push();
    translate(this.x, this.y);
    stroke(120, 230, 170);
    strokeWeight(2);
    line(0, -5, 0, 3); // corps
    line(-5, -2 + pas / 4, 5, -2 - pas / 4); // bras
    line(0, 3, -pas, 10); // jambes
    line(0, 3, pas, 10);
    fill(255, 225, 170);
    noStroke();
    circle(0, -9, 8); // tête
    if (this.#pv < PV) {
      fill(60);
      rect(-8, -19, 16, 3);
      fill(80, 220, 100);
      rect(-8, -19, 16 * (this.#pv / PV), 3);
    }
    pop();
  }
}
