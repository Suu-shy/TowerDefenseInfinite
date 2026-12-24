import Tourelle from './Tourelle.js';
import { volume, boite, cercle, teinter, halo } from './Art.js';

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

  // Deux tubes courts et un chargeur tambour ; l'élite en aligne trois en éventail, givrés
  peindreTete(c, niveau, elite) {
    if (elite) {
      for (const a of [-0.42, 0.42]) {
        c.save();
        c.rotate(a);
        this.peindreCanon(c, 4, 0, 17, 5, [96, 120, 160], [180, 235, 255]);
        c.restore();
      }
      this.peindreCanon(c, 4, 0, 20, 5, [96, 120, 160], [180, 235, 255]);
    } else {
      for (const s of [-1, 1]) this.peindreCanon(c, 4, s * 4, 21, 5.5);
    }
    volume(c, cercle(-9, 0, 6.5), teinter(this.couleur, -0.35), -9, 0, 6.5, 1.8);
    this.peindreDome(c, 10, niveau, elite);
  }

  dessinerElite(t) {
    halo(drawingContext, -9 * t, 0, 10 * t, [140, 220, 255], 0.55 + 0.25 * Math.sin(frameCount * 0.25));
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
