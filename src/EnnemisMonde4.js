import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, cercle, ovale, poly, boite, halo, ENCRE } from './Art.js';

// Mode Infini : deux ennemis qui n'existent nulle part ailleurs.
//   Régénérant : se soigne en continu (les tirs trop faibles ne servent à rien)
//   Fantôme    : devient intouchable par phases (les tirs qui arrivent pendant la phase sont perdus)

const DELAI_SOIN = 30; // frames entre deux soins
const PART_SOIN = 0.015; // part des PV max rendue à chaque soin (3 % par seconde)
const CYCLE_FANTOME = 180; // frames : 120 visibles, puis 60 en phase
const DEBUT_PHASE = 120;

export class Regenerant extends Ennemi {
  #age = 0;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.9, 90 * facteur, 14);
    this.recompense = Math.round(22 * facteur ** 0.15);
    this.degats = 3;
  }

  mettreAJour() {
    this.#age++;
    this.deplacer();
    if (this.#age % DELAI_SOIN === 0) this.soigner(this.pvMax * PART_SOIN);
  }

  get teinte() {
    return [70, 180, 100];
  }

  // Le régénérant : une pousse tenace qui se soigne
  peindre(c, r, image) {
    const pas = [0, 1, 0, -1][image];
    for (const s of [-1, 1]) volume(c, ovale(s * r * 0.45, r * 0.86 - Math.max(0, s * pas) * r * 0.18, r * 0.32, r * 0.2), [44, 110, 72], s * r * 0.45, r * 0.8, r * 0.3, 1.6);
    for (const s of [-1, 1]) {
      volume(c, ovale(s * r * 0.45, -r * 1.12 + pas * s * r * 0.06, r * 0.48, r * 0.24, s * -0.5), [130, 225, 90], s * r * 0.45, -r * 1.12, r * 0.45, 1.8);
    }
    trait(c, [[0, -r * 0.85], [0, -r * 1.15]], [44, 110, 72], r * 0.14, 1.2);
    volume(c, cercle(0, 0, r), this.teinte, 0, 0, r, 2.2);
    oeil(c, r * 0.0, -r * 0.3, r * 0.22);
    oeil(c, r * 0.52, -r * 0.3, r * 0.22);
    plat(c, poly([[r * 0.06, r * 0.14], [r * 0.3, r * 0.14], [r * 0.3, r * 0.0], [r * 0.5, r * 0.0], [r * 0.5, r * 0.14], [r * 0.74, r * 0.14], [r * 0.74, r * 0.36], [r * 0.5, r * 0.36], [r * 0.5, r * 0.6], [r * 0.3, r * 0.6], [r * 0.3, r * 0.36], [r * 0.06, r * 0.36]]), '#eafff0', 1.4);
  }

  animer(ctx, x, y, r) {
    for (let k = 0; k < 2; k++) {
      const v = (this.age * 0.018 + k * 0.5) % 1;
      const px = x + (k ? r : -r) * 0.8;
      const py = y - v * r * 1.4;
      ctx.globalAlpha = 1 - v;
      ctx.fillStyle = '#c4ffb8';
      ctx.fillRect(px - 3, py - 1, 6, 2);
      ctx.fillRect(px - 1, py - 3, 2, 6);
      ctx.globalAlpha = 1;
    }
  }
}

export class Fantome extends Ennemi {
  #age = 0;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.1, 70 * facteur, 12);
    this.recompense = Math.round(26 * facteur ** 0.15);
    this.degats = 3;
  }

  get enPhase() {
    return this.#age % CYCLE_FANTOME >= DEBUT_PHASE;
  }

  mettreAJour() {
    this.#age++;
    this.deplacer();
  }

  recevoirDegats(degats, ignoreArmure = false) {
    if (this.enPhase) return; // intouchable
    super.recevoirDegats(degats, ignoreArmure);
  }

  get teinte() {
    return [190, 175, 255];
  }

  get flotte() {
    return true;
  }

  get rythme() {
    return 0.1;
  }

  get opacite() {
    return this.enPhase ? 0.28 : 1;
  }

  // Le fantôme : un drap qui ondule
  peindre(c, r, image) {
    const o = [0, 0.1, 0.2, 0.1][image] * r;
    const drap = (ctx) => {
      ctx.moveTo(-r, r * 0.75);
      ctx.lineTo(-r, -r * 0.1);
      ctx.bezierCurveTo(-r, -r * 1.45, r, -r * 1.45, r, -r * 0.1);
      ctx.lineTo(r, r * 0.75);
      for (let k = 0; k < 4; k++) {
        const x = r - (k + 1) * r * 0.5;
        ctx.quadraticCurveTo(x + r * 0.25, r * 0.75 + (k % 2 ? -o : o) + r * 0.38, x, r * 0.75);
      }
      ctx.closePath();
    };
    halo(c, 0, 0, r * 1.8, [140, 120, 255], 0.22);
    volume(c, drap, this.teinte, 0, -r * 0.1, r * 1.1, 2.2);
    for (const x of [0.02, 0.56]) plat(c, ovale(r * x, -r * 0.3, r * 0.17, r * 0.27), '#2a1a5a', 0);
    plat(c, ovale(r * 0.32, r * 0.24, r * 0.14, r * 0.18), '#2a1a5a', 0);
    for (const x of [-0.06, 0.48]) plat(c, cercle(r * x, -r * 0.4, r * 0.06), '#ffffff', 0);
  }


}
