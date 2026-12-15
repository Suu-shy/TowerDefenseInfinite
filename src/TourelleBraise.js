import Tourelle from './Tourelle.js';

// Monde 2 — tourelle n°1 : tir rapide qui ENFLAMME (dégâts sur la durée qui ignorent l'armure).
// Chauffe vite : sans refroidissement, elle finit par surchauffer.
export default class TourelleBraise extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Braise', 25, 13, 150, 14, 8);
    this.couleur = [255, 120, 40];
    this.longueur = 26;
    this.largeur = 24;
    this.maximum = 16; // plafond du type : les emplacements sont partagés
    this.rayonAnneau = 135;
    this.chaleurParTir = 6;
    this.capacite = 'Étincelles : zone';
    this.sonTir = 'braise';
  }

  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    projectile.couleur = [255, 150, 50];
    projectile.brule = this.degatsEffectifs * 0.3; // par tick (toutes les 1/3 s, pendant 2 s)
    if (this.estElite) {
      projectile.rayonZone = 40;
      projectile.partZone = 0.5;
    }
    return projectile;
  }

  dessinerElite(t) {
    noStroke();
    fill(255, 220, 80, 200);
    circle(14 * t, 0, (6 + 2 * Math.sin(frameCount * 0.4)) * t);
  }
}
