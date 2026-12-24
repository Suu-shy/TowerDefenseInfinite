import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, cercle, ovale, poly, boite, ENCRE } from './Art.js';

// Deux petits pieds qui se lèvent l'un après l'autre
function pieds(c, r, image, couleur, ecart = 0.45) {
  const pas = [0, 1, 0, -1][image];
  for (const s of [-1, 1]) volume(c, ovale(s * r * ecart, r * 0.86 - Math.max(0, s * pas) * r * 0.2, r * 0.3, r * 0.2), couleur, s * r * ecart, r * 0.8, r * 0.3, 1.6);
}

// Fille n°2 : gros, lent et résistant, forme carrée.
export default class Ennemi2 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.85, 60 * facteur, 14);
    this.recompense = Math.round(5 * facteur ** 0.15);
    this.degats = 2;
  }

  get teinte() {
    return [245, 145, 45];
  }

  get rythme() {
    return 0.07;
  }

  // La brute orange aux défenses
  peindre(c, r, image) {
    pieds(c, r, image, [160, 80, 30], 0.55);
    volume(c, boite(-r, -r * 0.95, r * 2, r * 1.8, r * 0.55), this.teinte, 0, 0, r);
    plat(c, ovale(r * 0.2, r * 0.42, r * 0.66, r * 0.36), 'rgba(255,225,160,0.75)', 0);
    oeil(c, r * 0.02, -r * 0.22, r * 0.2);
    oeil(c, r * 0.56, -r * 0.22, r * 0.2);
    trait(c, [[-r * 0.3, -r * 0.56], [r * 0.3, -r * 0.42], [r * 0.86, -r * 0.58]], [120, 55, 20], r * 0.2, 1);
    trait(c, [[r * 0.0, r * 0.26], [r * 0.62, r * 0.26]], ENCRE, 1.8);
    for (const x of [0.08, 0.54]) plat(c, poly([[r * (x - 0.11), r * 0.28], [r * (x + 0.11), r * 0.28], [r * x, -r * 0.04]]), '#fff3d6', 1.2);
    volume(c, cercle(-r * 0.86, r * 0.2, r * 0.28), [225, 120, 35], -r * 0.86, r * 0.2, r * 0.28, 1.6);
  }
}
