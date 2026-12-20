import Entite from './Entite.js';

// Effet visuel éphémère : étincelle à la mort d'un ennemi, ou petit texte « +N $ » qui monte.
export default class Particule extends Entite {
  #age = 0;

  constructor(x, y, vx, vy, duree, couleur, texte = null) {
    super(x, y, vx, vy, 2 + Math.random() * 2);
    this.duree = duree;
    this.couleur = couleur;
    this.texte = texte;
  }

  // 1 -> 0 : part de vie restante (sert au rendu 3D)
  get vie() {
    return 1 - this.#age / this.duree;
  }

  mettreAJour() {
    this.deplacer();
    this.vx *= 0.96;
    this.vy *= 0.96;
    if (++this.#age >= this.duree) this.detruire();
  }

  afficher() {
    const vie = 1 - this.#age / this.duree;
    noStroke();
    fill(...this.couleur, 255 * vie);
    if (this.texte === null) {
      circle(this.x, this.y, this.rayon * 2 * (0.5 + vie / 2));
    } else {
      textAlign(CENTER, CENTER);
      textSize(9);
      text(this.texte, this.x, this.y);
    }
  }
}
