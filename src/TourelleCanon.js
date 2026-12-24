import Tourelle from './Tourelle.js';
import { boite, volume, halo } from './Art.js';

// Fille n°1 : polyvalente, triangle bleu marine de taille moyenne. 15 emplacements, anneau le plus éloigné.
export default class TourelleCanon extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Canon', 20, 15, 200, 40, 12);
    this.couleur = [255, 255, 190]; // bleu marine
    this.longueur = 28;
    this.largeur = 21;
    this.maximum = 15;
    this.rayonAnneau = 195;
    this.capacite = 'Double tir';
    this.marque = false; // Mode Infini : chaque tir marque la cible (+20 % de dégâts subis, toutes sources)
    this.sonTir = 'canon';
  }

  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.marque) {
      projectile.marque = true;
      projectile.couleur = [255, 235, 120];
    }
    return projectile;
  }

  // Élite : le 2e canon tire un instant APRÈS le 1er, vers une AUTRE cible (ou la même s'il n'y en a qu'une)
  tirer(cible, entites) {
    super.tirer(cible, entites);
    if (this.estElite) this.planifierSecondTir(this.trouverCible(entites, cible) ?? cible);
  }

  // Gros canon crème ; l'élite en porte deux, qui reculent chacun leur tour
  peindreTete(c, niveau, elite) {
    if (!elite) this.peindreCanon(c, 4, 0, 27, 10);
    else for (const s of [-1, 1]) this.peindreCanon(c, 4, s * 5.5, 27, 7.5, [86, 88, 122], [255, 200, 60]);
    this.peindreDome(c, 12, niveau, elite, -1);
  }

  animer(ctx, recul) {
    if (!this.estElite) {
      super.animer(ctx, recul);
      return;
    }
    [-5.5, 5.5].forEach((y, i) => {
      const r = this.recul[i];
      if (r > 0.55) halo(ctx, 36 - r * 5, y, 12 * r, [255, 220, 110], 1);
    });
  }
}
