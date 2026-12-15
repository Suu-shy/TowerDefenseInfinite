import Tourelle from './Tourelle.js';
import Son from './Son.js';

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
    this.sonTir = 'sniper';
  }

  // Élite : long canon fin + lunette
  dessinerElite(t) {
    stroke(235, 215, 255);
    strokeWeight(3 * t);
    line(10 * t, 0, 34 * t, 0);
    stroke(255, 120, 60);
    line(30 * t, 0, 34 * t, 0);
    noStroke();
    fill(255, 120, 60);
    circle(-2 * t, -9 * t, 7 * t);
  }

  // Élite : 1 tir sur 4 est un coup critique (dégâts x3, projectile orange et plus gros)
  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.estElite && Math.random() < 0.25) {
      projectile.degats *= 3;
      projectile.couleur = [255, 120, 60];
      projectile.rayon = 6;
      Son.jouer('critique');
    }
    return projectile;
  }
}
