import Ennemi from './Ennemi.js';
import { plat, volume, trait, oeil, cercle, ovale, poly, boite, reguliers, halo, ENCRE } from './Art.js';

const PAS = [0, 1, 0, -1];

// Monde 2 : seulement deux ennemis de base, un boss et un boss final.

// Le rampant : petit, rapide, losange rouge sombre.
export class Rampant extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.35, 26 * facteur, 10);
    this.recompense = Math.round(3 * facteur ** 0.15);
    this.degats = 2;
  }

  get teinte() {
    return [185, 48, 52];
  }

  get rythme() {
    return 0.2;
  }

  // Le rampant : araignée de lave à six pattes
  peindre(c, r, image) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * r * 0.55;
        const d = PAS[image] * (k === 1 ? -1 : 1) * s * r * 0.2;
        trait(c, [[x, r * 0.1], [x + s * r * 0.55 + d, s * r * 0.15 + r * 0.25], [x + s * r * 0.75 + d, r * 0.95]], [90, 28, 40], r * 0.2, 1.2);
      }
    }
    volume(c, poly([[-r * 1.05, 0], [-r * 0.45, -r * 0.72], [r * 0.5, -r * 0.78], [r * 1.12, -r * 0.05], [r * 0.5, r * 0.62], [-r * 0.45, r * 0.6]]), this.teinte, 0, 0, r);
    trait(c, [[-r * 0.7, -r * 0.08], [-r * 0.34, -r * 0.36], [-r * 0.2, r * 0.04], [r * 0.08, -r * 0.14]], '#ffb03a', 1.8);
    for (const [x, y, t] of [[0.46, -0.24, 0.17], [0.82, -0.18, 0.13], [0.62, 0.12, 0.11]]) plat(c, cercle(r * x, r * y, r * t), '#ffe36a', 1);
  }
}

// Le colosse : lent, énorme, armuré. La brûlure ignore son armure.
export class Colosse extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 1) {
    super(x, y, cibleX, cibleY, 0.7, 130 * facteur, 18);
    this.recompense = Math.round(8 * facteur ** 0.15);
    this.degats = 5;
    this.armure = 3 + 0.35 * numero;
  }

  get teinte() {
    return [122, 112, 128];
  }

  get rythme() {
    return 0.05;
  }

  // Le colosse : golem de pierre au cœur brûlant
  peindre(c, r, image) {
    for (const s of [-1, 1]) volume(c, boite(s * r * 0.5 - r * 0.28, r * 0.45 - Math.max(0, s * PAS[image]) * r * 0.16, r * 0.56, r * 0.55, r * 0.16), [88, 78, 96], s * r * 0.5, r * 0.6, r * 0.4);
    volume(c, reguliers(0, -r * 0.04, r, 7, -Math.PI / 2, r * 0.9), this.teinte, 0, 0, r, 2.2);
    for (const s of [-1, 1]) volume(c, reguliers(s * r * 1.05, r * 0.22 + s * PAS[image] * r * 0.1, r * 0.4, 6), [104, 94, 112], s * r * 1.05, r * 0.2, r * 0.4);
    halo(c, r * 0.18, r * 0.22, r * 0.8, [255, 120, 30], 0.45);
    plat(c, poly([[r * 0.18, -r * 0.1], [r * 0.45, r * 0.22], [r * 0.18, r * 0.6], [-r * 0.12, r * 0.22]]), '#ff8a2a', 2);
    plat(c, cercle(r * 0.18, r * 0.22, r * 0.12), '#fff0a0', 0);
    plat(c, boite(-r * 0.14, -r * 0.58, r * 0.76, r * 0.24, r * 0.1), ENCRE, 0);
    for (const x of [0.06, 0.44]) plat(c, cercle(r * x, -r * 0.46, r * 0.07), '#ffb03a', 0);
    trait(c, [[-r * 0.72, -r * 0.2], [-r * 0.42, r * 0.02], [-r * 0.52, r * 0.34]], 'rgba(30,20,50,0.6)', 1.6);
  }


}

// Le golem de magma : boss toutes les 5 vagues.
export class Golem extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 5) {
    super(x, y, cibleX, cibleY, 0.5, 600 * facteur, 30);
    this.recompense = Math.round(50 * facteur ** 0.15);
    this.degats = 9;
    this.armure = 1 + 0.4 * numero; // vague 5 : 3 ; vague 25 : 11
  }

  get teinte() {
    return [96, 66, 70];
  }

  get rythme() {
    return 0.045;
  }

  // Le golem de magma
  peindre(c, r, image) {
    for (const s of [-1, 1]) volume(c, boite(s * r * 0.45 - r * 0.28, r * 0.5 - Math.max(0, s * PAS[image]) * r * 0.14, r * 0.56, r * 0.5, r * 0.14), [66, 44, 52], s * r * 0.45, r * 0.65, r * 0.4, 2.4);
    for (const s of [-1, 1]) plat(c, poly([[s * r * 0.3, -r * 0.8], [s * r * 0.75, -r * 1.45], [s * r * 0.8, -r * 0.55]]), '#2c1c30', 2);
    volume(c, reguliers(0, -r * 0.05, r, 8, 0.4, r * 0.92), this.teinte, 0, 0, r, 2.8);
    for (const pts of [[[-0.8, -0.15], [-0.45, 0.05], [-0.55, 0.4], [-0.25, 0.62]], [[0.9, 0.05], [0.55, 0.22], [0.66, 0.55]], [[-0.3, -0.82], [-0.1, -0.56], [-0.34, -0.3]]]) {
      trait(c, pts.map(([x, y]) => [x * r, y * r]), '#ff7a1e', r * 0.09, r * 0.04);
    }
    plat(c, ovale(r * 0.14, r * 0.3, r * 0.42, r * 0.34), '#ff8a2a', 2.4);
    plat(c, ovale(r * 0.14, r * 0.3, r * 0.22, r * 0.18), '#fff0a8', 0);
    for (const x of [-0.02, 0.5]) plat(c, poly([[r * (x - 0.17), -r * 0.45], [r * (x + 0.17), -r * 0.36], [r * x, -r * 0.2]]), '#ffd25a', 1.4);
    for (const s of [-1, 1]) volume(c, reguliers(s * r * 1.08, r * 0.3, r * 0.38, 6, 0.3), [80, 54, 62], s * r * 1.08, r * 0.3, r * 0.38, 2.4);
  }

  animer(ctx, x, y, r) {
    halo(ctx, x, y + r * 0.3, r * 1.1, [255, 110, 30], 0.28 + 0.14 * Math.sin(this.age * 0.07));
  }
}

// Boss FINAL du Monde 2 : le Cœur du Volcan.
export class CoeurVolcan extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.35, 550 * facteur, 48);
    this.recompense = 300;
    this.degats = 14;
    this.armure = 12;
  }

  get teinte() {
    return [255, 105, 35];
  }

  get marge() {
    return 1.8;
  }

  get flotte() {
    return true;
  }

  // Le Cœur du Volcan : une coque d'obsidienne autour d'un brasier qui te regarde
  peindre(c, r) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 - Math.PI / 2;
      const l = r * (k % 2 ? 1.34 : 1.55);
      volume(c, poly([[Math.cos(a - 0.24) * r * 0.85, Math.sin(a - 0.24) * r * 0.85], [Math.cos(a) * l, Math.sin(a) * l], [Math.cos(a + 0.24) * r * 0.85, Math.sin(a + 0.24) * r * 0.85]]), [66, 42, 72], Math.cos(a) * r, Math.sin(a) * r, r * 0.4, 2.4);
    }
    volume(c, cercle(0, 0, r), [78, 46, 56], 0, 0, r, 3);
    volume(c, reguliers(0, r * 0.04, r * 0.7, 10, 0.2), this.teinte, 0, 0, r * 0.7, 2.6);
    plat(c, cercle(0, r * 0.06, r * 0.4), 'rgba(255,215,110,0.85)', 0);
    for (const s of [-1, 1]) plat(c, poly([[s * r * 0.45, -r * 0.3], [s * r * 0.1, -r * 0.14], [s * r * 0.3, r * 0.02]]), '#fffbe0', 2);
    trait(c, [[-r * 0.3, r * 0.34], [-r * 0.14, r * 0.24], [0, r * 0.38], [r * 0.14, r * 0.24], [r * 0.3, r * 0.34]], '#7a1c18', r * 0.07);
  }

  animer(ctx, x, y, r) {
    const p = Math.sin(this.age * 0.09);
    halo(ctx, x, y, r * (1.9 + 0.15 * p), [255, 90, 25], 0.34 + 0.12 * p);
  }
}
