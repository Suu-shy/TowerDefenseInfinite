import Tourelle from './Tourelle.js';

// Fille n°1 : polyvalente, triangle jaune pâle de taille moyenne. 15 emplacements, anneau le plus éloigné.
export default class TourelleCanon extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Canon', 20, 15, 200, 40, 12);
    this.couleur = [255, 255, 190];
    this.longueur = 28;
    this.largeur = 21;
    this.maximum = 15;
    this.rayonAnneau = 195;
    this.capacite = 'Double tir';
  }

  #delaiSecondTir = 0; // élite : frames avant le tir du 2e canon
  #recul2 = 0;
  #premiereCible = null; // cible du 1er canon

  // Élite : deux canons qui tirent l'un APRÈS l'autre (le 2e, un demi-cycle plus tard, sur une AUTRE cible
  // si possible). Même nombre de tirs qu'avant, mais décalés.
  tirer(cible, entites) {
    super.tirer(cible, entites);
    this.#premiereCible = cible;
    if (this.estElite) this.#delaiSecondTir = Math.max(2, Math.round(this.cadenceEffective / 2));
  }

  mettreAJour(entites) {
    super.mettreAJour(entites);
    this.#recul2 *= 0.86;
    if (this.#delaiSecondTir > 0 && --this.#delaiSecondTir === 0) {
      const cible = this.trouverCible(entites);
      if (cible === null) return;
      // On vise la cible la plus proche qui n'est pas celle du premier canon, sinon la même
      const premiere = this.#premiereCible;
      const autre = premiere && !premiere.estMort ? this.trouverCible(entites, premiere) : null;
      const visee = autre ?? cible;
      this.angle = Math.atan2(visee.y - this.y, visee.x - this.x);
      entites.push(this.creerProjectile(visee));
      this.#recul2 = 1;
    }
  }

  // Arme : un gros tube ; à l'élite, deux tubes jumeaux (le recul de chacun suit son propre tir)
  dessinerArme() {
    const n = this.niveau;
    const L = this.longueur;
    const W = this.largeur;
    const elite = this.estElite;
    const tubes = elite ? [-W * 0.2, W * 0.2] : [0];
    const larg = elite ? 4.2 : Math.min(6.5, 3.6 + n * 0.55);
    const bande = this.couleurClaire;
    tubes.forEach((oy, k) => {
      const rec = (k === 0 ? this.recul : this.#recul2) * 4.5;
      const lon = L * 0.5 + 5 + (n >= 4 ? 3 : 0) - rec;
      noStroke();
      fill(24, 26, 30);
      rect(-L * 0.1, oy - larg / 2 - 1.2, lon + L * 0.1, larg + 2.4, 1);
      fill(185, 192, 198);
      rect(-L * 0.1, oy - larg / 2, lon + L * 0.1, larg);
      fill(255, 255, 255, 160);
      rect(-L * 0.1, oy - larg / 2 + 0.6, lon + L * 0.1, 1.2);
      fill(...bande);
      rect(lon * 0.45, oy - larg / 2 - 0.8, 2.4, larg + 1.6);
      fill(55, 60, 66);
      rect(lon - 4, oy - larg / 2 - 1.8, 5, larg + 3.6, 1);
      const flash = k === 0 ? this.recul : this.#recul2;
      if (flash > 0.55) {
        fill(255, 240, 170, 255 * flash);
        triangle(lon + 1, oy - larg, lon + 1, oy + larg, lon + 9 + 7 * flash, oy);
      }
    });
  }
}
