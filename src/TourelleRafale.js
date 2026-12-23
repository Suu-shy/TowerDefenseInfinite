import Tourelle from './Tourelle.js';

// Fille n°3 : courte portée, tir très rapide, triangle turquoise court et large.
// 8 emplacements, anneau intermédiaire.
export default class TourelleRafale extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Rafale', 35, 12, 150, 9, 3.5);
    this.couleur = [60, 220, 210];
    this.longueur = 26;
    this.largeur = 26;
    this.maximum = 8;
    this.rayonAnneau = 125;
    this.capacite = 'Gel : ralentit de 50 %';
  }

  // Élite : chaque tir ralentit l'ennemi touché (sa barre de vie devient bleue)
  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.estElite) {
      projectile.ralentit = true;
      projectile.couleur = [140, 220, 255];
    }
    return projectile;
  }

  // Arme : tubes de gatling (2 -> 3) dans un manchon ; chaque tube recule un peu à son tour
  dessinerArme() {
    const n = this.niveau;
    const L = this.longueur;
    const W = this.largeur;
    const nb = n >= 2 ? 3 : 2;
    const ecart = W * (nb === 3 ? 0.2 : 0.24);
    const phase = Math.floor(frameCount / 3) % nb;
    for (let k = 0; k < nb; k++) {
      const oy = (k - (nb - 1) / 2) * ecart;
      const rec = this.recul * (k === phase ? 3.5 : 1.2);
      const lon = L * 0.5 + 5 - rec;
      noStroke();
      fill(24, 26, 30);
      rect(-L * 0.05, oy - 2.1, lon + L * 0.05, 4.2, 1);
      fill(185, 192, 198);
      rect(-L * 0.05, oy - 1.5, lon + L * 0.05, 3);
      fill(255, 255, 255, 150);
      rect(-L * 0.05, oy - 1.4, lon + L * 0.05, 0.9);
      fill(55, 60, 66);
      rect(lon - 2.5, oy - 2.3, 3.5, 4.6, 1);
      if (this.recul > 0.5 && k === phase) {
        fill(210, 250, 255, 255 * this.recul);
        triangle(lon + 1, oy - 3, lon + 1, oy + 3, lon + 7 + 5 * this.recul, oy);
      }
    }
    // Manchon (niv. 4+)
    if (n >= 4) {
      fill(...this.couleurClaire);
      rect(L * 0.18, -ecart * (nb - 1) / 2 - 3, 3, ecart * (nb - 1) + 6, 1);
    }
    fill(30, 34, 40);
    rect(-L * 0.08, -ecart * (nb - 1) / 2 - 3.5, 4, ecart * (nb - 1) + 7, 1);
  }
}
