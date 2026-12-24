import Tourelle from './Tourelle.js';
import { plat, volume, boite, cercle, ovale, halo } from './Art.js';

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

  // Gros tube court sur flasques
  peindreTete(c, niveau, elite) {
    for (const s of [-1, 1]) volume(c, boite(-13, s * 11 - 4, 20, 8, 3), [120, 92, 76], -3, s * 11, 10, 1.8);
    volume(c, boite(-8, -9, 24, 18, 5), [100, 104, 132], 4, 0, 12, 2);
    if (niveau >= 3) for (const x of [-1, 8]) plat(c, boite(x, -9, 3, 18, 1), elite ? '#ffd84a' : '#c9a066', 1);
    volume(c, ovale(16, 0, 5.5, 11.5), this.couleur, 16, 0, 11, 2);
    plat(c, ovale(16.6, 0, 3, 7.5), '#1c1433', 0);
    this.peindreDome(c, 8, niveau, elite, -8);
  }

  dessinerElite(t) {
    halo(drawingContext, 17 * t, 0, 8 * t, [255, 170, 60], 0.45 + 0.3 * Math.sin(frameCount * 0.15));
  }
}
