import Entite from './Entite.js';
import { halo, rgb } from './Art.js';

const DUREE = 18; // frames d'affichage

// Onde de choc (tourelle Nova) : anneau qui s'élargit jusqu'à la portée puis s'efface.
export default class Onde extends Entite {
  #age = 0;

  constructor(x, y, portee, couleur) {
    super(x, y, 0, 0, 0);
    this.portee = portee;
    this.couleur = couleur;
  }

  // 0 -> 1 : avancement de l'onde (sert au rendu 3D)
  get progression() {
    return this.#age / DUREE;
  }

  mettreAJour() {
    if (++this.#age >= DUREE) this.detruire();
  }

  afficher() {
    const ctx = drawingContext;
    const t = this.#age / DUREE;
    const R = this.portee * (0.2 + 0.8 * t);
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, R, 0, Math.PI * 2);
    ctx.fillStyle = rgb(this.couleur, 0.1 * (1 - t));
    ctx.fill();
    for (const [epais, alpha, couleur] of [[14, 0.25, this.couleur], [6, 0.8, this.couleur], [2, 1, [255, 255, 255]]]) {
      ctx.lineWidth = epais * (1 - t) + 1;
      ctx.strokeStyle = rgb(couleur, alpha * (1 - t));
      ctx.stroke();
    }
    ctx.restore();
    halo(ctx, this.x, this.y, 50 * (1 - t) + 10, this.couleur, 1 - t);
  }
}
