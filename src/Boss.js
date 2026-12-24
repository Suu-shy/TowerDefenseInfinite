import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, cercle, ovale, poly } from './Art.js';

// Deux petits pieds qui se lèvent l'un après l'autre
function pieds(c, r, image, couleur, ecart = 0.45) {
  const pas = [0, 1, 0, -1][image];
  for (const s of [-1, 1]) volume(c, ovale(s * r * ecart, r * 0.86 - Math.max(0, s * pas) * r * 0.2, r * 0.3, r * 0.2), couleur, s * r * ecart, r * 0.8, r * 0.3, 1.6);
}

// Fille n°3 : le boss (toutes les 5 vagues). Énorme, lent, très résistant.
export default class Boss extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 5) {
    super(x, y, cibleX, cibleY, 0.55, 450 * facteur, 30);
    this.recompense = Math.round(40 * facteur ** 0.15);
    this.degats = 5;
    this.armure = 0.35 * numero; // vague 30 : 10,5
  }

  get teinte() {
    return [200, 45, 85];
  }

  get rythme() {
    return 0.05;
  }

  // L'ogre écarlate
  peindre(c, r, image) {
    pieds(c, r, image, [110, 20, 55], 0.5);
    for (const s of [-1, 1]) {
      plat(c, (ctx) => {
        ctx.moveTo(s * r * 0.35, -r * 0.82);
        ctx.quadraticCurveTo(s * r * 1.35, -r * 0.95, s * r * 1.08, -r * 1.55);
        ctx.quadraticCurveTo(s * r * 1.02, -r * 1.0, s * r * 0.82, -r * 0.45);
        ctx.closePath();
      }, '#f4dcc0', 2);
    }
    volume(c, cercle(0, 0, r), this.teinte, 0, 0, r, 2.6);
    plat(c, ovale(r * 0.18, r * 0.42, r * 0.58, r * 0.34), '#3b0f28', 2);
    for (let k = 0; k < 4; k++) {
      const x = -r * 0.24 + k * r * 0.27;
      plat(c, poly([[x, r * 0.16], [x + r * 0.2, r * 0.14], [x + r * 0.1, r * 0.4]]), '#fff6e0', 0.8);
      plat(c, poly([[x + r * 0.08, r * 0.73], [x + r * 0.26, r * 0.7], [x + r * 0.17, r * 0.5]]), '#fff6e0', 0.8);
    }
    oeil(c, -r * 0.05, -r * 0.28, r * 0.19, '#c01830');
    oeil(c, r * 0.55, -r * 0.28, r * 0.19, '#c01830');
    trait(c, [[-r * 0.34, -r * 0.62], [r * 0.25, -r * 0.4], [r * 0.86, -r * 0.62]], [90, 14, 45], r * 0.15, 1.4);
    for (const s of [-1, 1]) volume(c, cercle(s * r * 1.02, r * 0.26, r * 0.27), [180, 38, 75], s * r * 1.02, r * 0.26, r * 0.27, 2);
  }
}
