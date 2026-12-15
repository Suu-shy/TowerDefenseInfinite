import Tourelle from './Tourelle.js';

// Monde 2 — tourelle n°2 (zone à acheter) : longue portée, obus lent qui explose en zone.
// Un tir fait beaucoup chauffer : à surveiller.
export default class TourelleMortier extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Mortier', 60, 20, 300, 110, 40);
    this.couleur = [205, 175, 120];
    this.longueur = 34;
    this.largeur = 28;
    this.maximum = 10;
    this.rayonAnneau = 205;
    this.prixZone = 700;
    this.chaleurParTir = 32;
    this.capacite = 'Grappe : zone x1,8';
    this.sonTir = 'mortier';
  }

  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    projectile.vitesse = 4.5;
    projectile.rayon = 7;
    projectile.rayonZone = this.estElite ? 100 : 55;
    projectile.partZone = 0.8;
    return projectile;
  }

  dessinerElite(t) {
    noFill();
    stroke(255, 200, 80);
    strokeWeight(3 * t);
    circle(0, 0, 22 * t);
  }
}
