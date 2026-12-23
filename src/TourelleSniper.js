import Tourelle from './Tourelle.js';

// Fille n°2 : très longue portée, tir lent et puissant, triangle violet long et fin.
// 5 emplacements, anneau le plus proche de la base.
export default class TourelleSniper extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Sniper', 50, 22, 280, 100, 70);
    this.couleur = [190, 120, 255];
    this.longueur = 44;
    this.largeur = 25;
    this.maximum = 5;
    this.rayonAnneau = 75;
    this.capacite = 'Critiques x3 (25 %)';
  }

  // Élite : 1 tir sur 4 est un coup critique (dégâts x3, projectile orange et plus gros)
  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.estElite && Math.random() < 0.25) {
      projectile.degats *= 3;
      projectile.couleur = [255, 120, 60];
      projectile.rayon = 6;
    }
    return projectile;
  }

  // Arme : long canon fin, lunette, frein de bouche ; bipied stabilisateur à partir du niveau 4
  dessinerArme() {
    const n = this.niveau;
    const L = this.longueur;
    const rec = this.recul * 5;
    const lon = L * 0.5 + 12 + n * 1.5 - rec;
    const larg = 2.6 + n * 0.3;
    noStroke();
    if (n >= 4) {
      stroke(150, 156, 162);
      strokeWeight(1.6);
      line(lon * 0.45, 0, lon * 0.3, -9);
      line(lon * 0.45, 0, lon * 0.3, 9);
      noStroke();
    }
    fill(24, 26, 30);
    rect(-L * 0.18, -larg / 2 - 1.2, lon + L * 0.18, larg + 2.4, 1);
    fill(185, 192, 198);
    rect(-L * 0.18, -larg / 2, lon + L * 0.18, larg);
    fill(255, 255, 255, 150);
    rect(-L * 0.18, -larg / 2 + 0.5, lon + L * 0.18, 1);
    fill(55, 60, 66); // frein de bouche à fentes
    rect(lon - 8, -larg / 2 - 1.6, 9, larg + 3.2, 1);
    fill(20, 22, 26);
    rect(lon - 6, -larg / 2 - 1.6, 1.2, larg + 3.2);
    rect(lon - 3.5, -larg / 2 - 1.6, 1.2, larg + 3.2);
    // Lunette
    fill(24, 26, 30);
    rect(-L * 0.12, -larg / 2 - 6.2, 13, 4, 1.5);
    fill(...this.couleurClaire);
    rect(-L * 0.12 + 1, -larg / 2 - 5.4, 11, 2.4, 1);
    fill(255, 90, 90, 200);
    circle(-L * 0.12 + 12.5, -larg / 2 - 4.2, 2.2); // lentille
    if (this.recul > 0.55) {
      fill(255, 235, 170, 255 * this.recul);
      triangle(lon + 1, -larg * 1.4, lon + 1, larg * 1.4, lon + 14 + 10 * this.recul, 0);
    }
  }
}
