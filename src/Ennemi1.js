import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, cercle, ovale, poly, ENCRE } from './Art.js';

// Deux petits pieds qui se lèvent l'un après l'autre
function pieds(c, r, image, couleur, ecart = 0.45) {
  const pas = [0, 1, 0, -1][image];
  for (const s of [-1, 1]) volume(c, ovale(s * r * ecart, r * 0.86 - Math.max(0, s * pas) * r * 0.2, r * 0.3, r * 0.2), couleur, s * r * ecart, r * 0.8, r * 0.3, 1.6);
}

// Fille n°1 : petit et rapide, forme ronde.
// `facteur` = multiplicateur de vie qui augmente à chaque vague.
export default class Ennemi1 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.5, 18 * facteur, 9);
    this.recompense = Math.round(2 * facteur ** 0.15);
    this.degats = 1; // par seconde au contact de la base
  }

  get teinte() {
    return [235, 70, 85];
  }

  get rythme() {
    return 0.13;
  }

  // Le diablotin rouge
  peindre(c, r, image) {
    pieds(c, r, image, [150, 30, 60]);
    for (const s of [-1, 1]) plat(c, poly([[s * r * 0.3, -r * 0.8], [s * r * 0.85, -r * 1.45], [s * r * 0.82, -r * 0.55]]), '#ffe9c2', 1.6);
    volume(c, cercle(0, 0, r), this.teinte, 0, 0, r);
    oeil(c, -r * 0.08, -r * 0.18, r * 0.3);
    oeil(c, r * 0.56, -r * 0.18, r * 0.3);
    trait(c, [[-r * 0.02, r * 0.34], [r * 0.28, r * 0.5], [r * 0.62, r * 0.3]], ENCRE, 1.6);
    plat(c, poly([[r * 0.12, r * 0.42], [r * 0.3, r * 0.48], [r * 0.19, r * 0.68]]), '#ffffff', 0.8);
  }
}
