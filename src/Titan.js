import Ennemi from './Ennemi.js';
import { plat, volume, cercle, ovale, poly, boite, reguliers, halo } from './Art.js';

// Deux petits pieds qui se lèvent l'un après l'autre
function pieds(c, r, image, couleur, ecart = 0.45) {
  const pas = [0, 1, 0, -1][image];
  for (const s of [-1, 1]) volume(c, ovale(s * r * ecart, r * 0.86 - Math.max(0, s * pas) * r * 0.2, r * 0.3, r * 0.2), couleur, s * r * ecart, r * 0.8, r * 0.3, 1.6);
}

// Boss FINAL du Monde 1 (vague 50) : immense, lent, très blindé. Quand il tombe, le monde est terminé.
export default class Titan extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.4, 700 * facteur, 46);
    this.recompense = 200;
    this.degats = 12;
    this.armure = 20;
  }

  get teinte() {
    return [120, 45, 110];
  }

  get rythme() {
    return 0.035;
  }

  get marge() {
    return 1.8;
  }

  // Le Titan : colosse couronné à trois yeux
  peindre(c, r, image) {
    pieds(c, r, image, [66, 24, 70], 0.5);
    for (const s of [-1, 1]) {
      volume(c, ovale(s * r * 0.98, r * 0.3, r * 0.3, r * 0.44, s * -0.25), [96, 34, 92], s * r, r * 0.3, r * 0.4, 2.4);
    }
    volume(c, boite(-r * 0.92, -r * 0.82, r * 1.84, r * 1.66, r * 0.7), this.teinte, 0, 0, r, 3);
    for (const s of [-1, 1]) volume(c, cercle(s * r * 0.82, -r * 0.36, r * 0.34), [235, 182, 52], s * r * 0.82, -r * 0.36, r * 0.34, 2.4);
    volume(c, reguliers(0, r * 0.42, r * 0.34, 4), [240, 190, 55], 0, r * 0.42, r * 0.34, 2);
    plat(c, reguliers(0, r * 0.42, r * 0.14, 4), '#ff4f8b', 1.4);
    plat(c, boite(-r * 0.46, -r * 0.4, r * 1.04, r * 0.34, r * 0.16), '#1a0b26', 2);
    for (const x of [-0.26, 0.06, 0.38]) plat(c, cercle(r * x, -r * 0.23, r * 0.09), '#ffd84a', 0);
    volume(c, poly([[-r * 0.6, -r * 0.7], [-r * 0.72, -r * 1.3], [-r * 0.32, -r * 1.0], [0, -r * 1.45], [r * 0.32, -r * 1.0], [r * 0.72, -r * 1.3], [r * 0.6, -r * 0.7]]), [250, 200, 60], 0, -r, r * 0.7, 2.4);
    plat(c, cercle(0, -r * 0.92, r * 0.09), '#ff4f8b', 1.4);
  }

  animer(ctx, x, y, r) {
    halo(ctx, x, y - r * 0.23, r * 0.75, [255, 200, 60], 0.18 + 0.1 * Math.sin(this.age * 0.1));
  }
}
