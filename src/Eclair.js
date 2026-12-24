import Entite from './Entite.js';
import { trait, halo, rgb } from './Art.js';

const DUREE = 10; // frames d'affichage

// Éclair en chaîne (tourelle Foudre) : trait zigzag qui s'estompe vite.
export default class Eclair extends Entite {
  #age = 0;

  // points = [{x, y}, ...] : la tourelle puis chaque ennemi touché
  constructor(points, couleur) {
    super(points[0].x, points[0].y, 0, 0, 0);
    this.couleur = couleur;
    this.trace = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const pas = 5;
      const longueur = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / longueur; // normale au segment : sert au zigzag
      const ny = (b.x - a.x) / longueur;
      for (let k = 1; k <= pas; k++) {
        const t = k / pas;
        const decalage = k === pas ? 0 : (Math.random() - 0.5) * 14;
        this.trace.push({ x: a.x + (b.x - a.x) * t + nx * decalage, y: a.y + (b.y - a.y) * t + ny * decalage });
      }
    }
  }

  mettreAJour() {
    if (++this.#age >= DUREE) this.detruire();
  }

  afficher() {
    const ctx = drawingContext;
    const alpha = 1 - this.#age / DUREE;
    const points = this.trace.map((p) => [p.x, p.y]);
    ctx.save();
    trait(ctx, points, rgb(this.couleur, alpha * 0.3), 11);
    trait(ctx, points, rgb(this.couleur, alpha * 0.85), 4.5);
    trait(ctx, points, rgb([255, 255, 255], alpha), 1.6);
    ctx.restore();
    for (let i = 5; i < this.trace.length; i += 5) halo(ctx, this.trace[i].x, this.trace[i].y, 17, this.couleur, alpha);
  }
}
