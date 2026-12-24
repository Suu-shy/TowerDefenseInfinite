import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, ovale, poly } from './Art.js';

// Fille n°4 : l'éclaireur (à partir de la vague 6). Minuscule, très rapide, fragile : triangle jaune.
export default class Ennemi3 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 2.6, 9 * facteur, 7);
    this.recompense = Math.round(3 * facteur ** 0.15);
    this.degats = 1;
    this.angle = Math.atan2(cibleY - y, cibleX - x); // pointe vers la base
  }

  get teinte() {
    return [245, 220, 60];
  }

  get flotte() {
    return true;
  }

  get rythme() {
    return 0.35;
  }

  get marge() {
    return 2.4;
  }

  // L'éclaireur : une guêpe pressée
  peindre(c, r, image) {
    const aile = [-0.9, -0.55, -0.2, -0.55][image];
    plat(c, ovale(-r * 0.5, -r * 0.75, r * 0.9, r * 0.4, aile), 'rgba(215,240,255,0.8)', 1.2);
    plat(c, poly([[-r * 0.8, -r * 0.25], [-r * 1.75, r * 0.12], [-r * 0.8, r * 0.4]]), '#3a2a4a', 1.2);
    const corps = ovale(0, 0, r * 1.18, r * 0.86);
    volume(c, corps, this.teinte, 0, 0, r);
    for (const x of [-0.55, -0.05]) trait(c, [[r * x, -r * 0.66], [r * (x - 0.1), r * 0.66]], '#3a2a4a', r * 0.24);
    plat(c, corps, 'rgba(0,0,0,0)', 1.8);
    oeil(c, r * 0.62, -r * 0.14, r * 0.42);
    plat(c, ovale(r * 0.12, -r * 0.95, r * 0.8, r * 0.34, aile + 0.45), 'rgba(235,250,255,0.85)', 1.2);
  }
}
