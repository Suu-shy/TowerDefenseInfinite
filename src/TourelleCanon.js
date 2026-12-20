import Tourelle from './Tourelle.js';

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

  // Élite : deux canons jumelés avec recul alterné
  dessinerTriangle(x, y, angle, taille) {
    super.dessinerTriangle(x, y, angle, taille);
    if (!this.estElite) return;
    push();
    translate(x, y);
    rotate(angle);
    strokeCap(SQUARE);
    [-4, 4].forEach((decalage, i) => {
      const recul = this.recul[i] * 3 * taille;
      const bout = 20 * taille - recul;
      stroke(70);
      strokeWeight(5 * taille);
      line(-recul, decalage * taille, bout, decalage * taille);
      stroke(255, 200, 60);
      line(bout - 4 * taille, decalage * taille, bout, decalage * taille);
      if (this.recul[i] > 0.6) {
        noStroke();
        fill(255, 240, 150, 230);
        circle(bout + 4 * taille, decalage * taille, 9 * taille * this.recul[i]);
      }
    });
    pop();
  }
}
