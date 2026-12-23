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
    this.gelDeBase = false; // Mode Infini : le gel est actif dès le niveau 1 (l'élite le renforce)
    this.sonTir = 'rafale';
  }

  // Élite : trois canons en éventail
  dessinerElite(t) {
    stroke(210, 245, 255);
    strokeWeight(3 * t);
    strokeCap(SQUARE);
    for (const a of [-0.35, 0, 0.35]) line(6 * t, 0, 6 * t + Math.cos(a) * 14 * t, Math.sin(a) * 14 * t);
    noStroke();
    fill(140, 220, 255, 200);
    circle(-6 * t, 0, 9 * t);
  }

  // Élite : chaque tir ralentit l'ennemi touché (sa barre de vie devient bleue)
  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.gelDeBase || this.estElite) {
      projectile.ralentit = true;
      projectile.vitesseRalenti = this.gelDeBase && this.estElite ? 0.3 : 0.5; // élite avec gel de base : gel profond
      projectile.couleur = [140, 220, 255];
    }
    return projectile;
  }
}
