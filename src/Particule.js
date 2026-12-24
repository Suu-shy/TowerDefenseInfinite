import Entite from './Entite.js';
import { plat, halo, sprite, rgb, ENCRE } from './Art.js';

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

  // Éclat tournoyant, ou « +N $ » cerné d'encre qui grossit à l'apparition (images mises en cache)
  afficher() {
    const ctx = drawingContext;
    const vie = 1 - this.#age / this.duree;
    const alpha = Math.min(1, vie * 1.8);
    const teinte = rgb(this.couleur);
    if (this.texte === null) {
      const r = this.rayon * (0.6 + vie * 0.7);
      sprite(ctx, 'eclat' + teinte, 9, (c) => {
        halo(c, 0, 0, 9, this.couleur, 0.55);
        plat(c, (k) => {
          k.moveTo(5, 0);
          k.lineTo(0, 3.5);
          k.lineTo(-3.5, 0);
          k.lineTo(0, -3.5);
          k.closePath();
        }, teinte, 1);
      }, this.x, this.y, { angle: this.#age * 0.25 + this.rayon * 3, sx: r / 3, sy: r / 3, alpha });
    } else {
      const pop = 1 + Math.max(0, 1 - this.#age / 8) * 0.5;
      const demi = this.texte.length * 5 + 6;
      sprite(ctx, 'texte' + this.texte + teinte, demi, (c) => {
        c.font = '9px "Press Start 2P", monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 3.5;
        c.lineJoin = 'round';
        c.strokeStyle = ENCRE;
        c.strokeText(this.texte, 0, 0);
        c.fillStyle = teinte;
        c.fillText(this.texte, 0, 0);
      }, this.x, this.y, { sx: pop, sy: pop, alpha });
    }
  }
}
