import Ennemi from './Ennemi.js';
import { plat, volume, trait, cercle, boite } from './Art.js';

// Monde 1 : le blindé (à partir de la vague 12). Lent, costaud, ARMURÉ : chaque coup perd `armure` points
// (au moins 75 % du coup est retiré si le tir est faible). Les tirs puissants (Sniper) et les zones passent mieux.
export default class Ennemi4 extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 12) {
    super(x, y, cibleX, cibleY, 1.0, 45 * facteur, 12);
    this.recompense = Math.round(6 * facteur ** 0.15);
    this.degats = 3;
    this.armure = 2 + 0.4 * numero; // vague 12 : 6,8 ; vague 40 : 18
  }

  get teinte() {
    return [130, 145, 180];
  }

  get rythme() {
    return 0.11;
  }

  // Le scarabée blindé : casque d'acier, visière lumineuse
  peindre(c, r, image) {
    const pas = [0, 1, 0, -1][image];
    for (const x of [-0.65, 0, 0.65]) {
      const d = pas * (x === 0 ? -1 : 1) * r * 0.16;
      trait(c, [[r * x, r * 0.45], [r * x + d, r * 0.98]], [70, 72, 100], r * 0.2, 1.4);
    }
    const coque = (ctx) => {
      ctx.moveTo(-r * 1.1, r * 0.55);
      ctx.bezierCurveTo(-r * 1.15, -r * 0.7, -r * 0.6, -r * 1.1, 0, -r * 1.1);
      ctx.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.15, -r * 0.7, r * 1.1, r * 0.55);
      ctx.closePath();
    };
    volume(c, coque, this.teinte, 0, 0, r);
    trait(c, [[-r * 0.3, -r * 1.02], [-r * 0.38, r * 0.5]], 'rgba(30,20,60,0.45)', 1.8);
    plat(c, boite(-r * 0.2, -r * 0.3, r * 1.22, r * 0.5, r * 0.22), '#211a3a', 1.6);
    for (const x of [0.22, 0.68]) plat(c, cercle(r * x, -r * 0.05, r * 0.13), '#63f0ff', 0);
    for (const [x, y] of [[-0.78, -0.2], [-0.6, 0.3], [0.45, -0.72], [0.7, 0.34]]) plat(c, cercle(r * x, r * y, r * 0.09), '#dfe6fa', 1);
  }
}
