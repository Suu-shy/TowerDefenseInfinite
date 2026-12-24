import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';

const AIDE = 0.5; // refroidissement par frame donné à chaque tourelle voisine (niveau 1)
const GAIN_NIVEAU = 0.3; // +30 % par niveau
const BONUS_SURCHARGE = 2.5; // Overcharge : refroidissement x2,5

// Monde 2 — tourelle n°3 (zone à acheter) : NE TIRE PAS. Soutien : refroidit toutes les tourelles de sa portée.
// Élite : un givre ralentit aussi les ennemis dans sa portée.
export default class TourelleCryo extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Cryo', 50, 14, 190, 999, 0);
    this.couleur = [120, 200, 255];
    this.longueur = 24;
    this.largeur = 24;
    this.maximum = 8;
    this.rayonAnneau = 80;
    this.prixZone = 400;
    this.capacite = 'Givre : ralentit les ennemis';
    this.viseUneCible = false;
    this.gelZone = 0; // Mode Infini : part de vitesse conservée par les ennemis de la portée dès le niveau 1 (0 = pas de gel de base)
  }

  mettreAJour(entites) {
    const aide = AIDE * (1 + GAIN_NIVEAU * (this.niveau - 1)) * (this.surcharge ? BONUS_SURCHARGE : 1);
    for (const e of entites) {
      if (e === this || dist(this.x, this.y, e.x, e.y) > this.portee) continue;
      if (e instanceof Tourelle) e.refroidir(aide);
      else if (e instanceof Ennemi && !e.estMort) {
        if (this.estElite) e.ralentir(this.gelZone > 0 ? Math.min(0.5, this.gelZone) : 0.5);
        else if (this.gelZone > 0) e.ralentir(this.gelZone);
      }
    }
  }

  // Pas de cible : le soutien reste immobile
  afficher() {
    noFill();
    stroke(...this.couleur, 35 + 25 * Math.sin(frameCount * 0.08));
    strokeWeight(1);
    circle(this.x, this.y, this.rayon * 3.2);
    super.afficher();
  }

  dessinerElite(t) {
    noFill();
    stroke(220, 245, 255);
    strokeWeight(2 * t);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      line(0, 0, Math.cos(a) * 9 * t, Math.sin(a) * 9 * t);
    }
  }
}
