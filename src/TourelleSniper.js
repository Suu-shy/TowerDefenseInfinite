import Tourelle from './Tourelle.js';
import Son from './Son.js';
import { plat, volume, boite, cercle, poly, halo } from './Art.js';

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

  // Long canon fin, frein de bouche et lunette
  peindreTete(c, niveau, elite) {
    this.peindreCanon(c, 4, 0, 34, 5.5, elite ? [120, 100, 160] : [86, 88, 122]);
    volume(c, poly([[-17, -6], [-8, -8], [-8, 8], [-17, 6]]), [86, 70, 130], -12, 0, 8, 1.8);
    this.peindreDome(c, 10.5, niveau, elite);
    volume(c, boite(-6, -12.5, 16, 5.5, 2), [70, 64, 104], 2, -10, 8, 1.6);
    plat(c, cercle(10, -9.7, 2.6), elite ? '#ff8a3c' : '#8fe9ff', 1.2);
  }

  dessinerElite(t) {
    halo(drawingContext, 10 * t, -9.7 * t, 6 * t, [255, 130, 60], 0.6 + 0.4 * Math.sin(frameCount * 0.2));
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
