import Tourelle from './Tourelle.js';
import { plat, volume, boite, cercle, poly, halo } from './Art.js';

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

  // Lance-flammes et son réservoir
  peindreTete(c, niveau, elite) {
    this.peindreCanon(c, 4, 0, 12, 8, [96, 80, 100], [120, 100, 120]);
    volume(c, poly([[15, -5], [23, -8.5], [23, 8.5], [15, 5]]), elite ? [255, 205, 70] : [140, 118, 130], 19, 0, 8, 1.8);
    volume(c, boite(-17, -9, 11, 18, 5), [190, 60, 50], -12, 0, 10, 1.8);
    plat(c, boite(-15, -2, 7, 4, 1), '#ffd84a', 1);
    this.peindreDome(c, 10.5, niveau, elite);
  }

  animer(ctx) {
    const p = Math.sin(frameCount * 0.5 + this.x);
    halo(ctx, 24, 0, 6 + 1.5 * p, [255, 120, 30], 0.9);
    halo(ctx, 24, 0, 3, [255, 230, 120], 1);
  }

  dessinerElite(t) {
    halo(drawingContext, 25 * t, 0, (11 + 3 * Math.sin(frameCount * 0.4)) * t, [255, 200, 70], 0.8);
  }
}
