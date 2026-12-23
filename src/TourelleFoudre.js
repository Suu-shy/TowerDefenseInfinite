import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import Eclair from './Eclair.js';

const PORTEE_REBOND = 100; // distance max entre deux ennemis enchaînés
const PERTE_REBOND = 0.8; // chaque rebond fait 80 % des dégâts du précédent

// Fille n°4 : tourelle de la ZONE 2 (à acheter). Éclair instantané qui rebondit entre ennemis proches.
export default class TourelleFoudre extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Foudre', 120, 14, 210, 55, 20);
    this.couleur = [255, 100, 170];
    this.longueur = 30;
    this.largeur = 22;
    this.maximum = 10;
    this.rayonAnneau = 265;
    this.prixZone = 1500;
    this.capacite = 'Chaîne : 6 cibles';
    this.sonTir = 'foudre';
  }

  get rebonds() {
    return this.estElite ? 6 : 3; // nombre total d'ennemis touchés
  }

  // Élite : orbe lumineux à la pointe + arcs électriques qui crépitent
  dessinerElite(t) {
    noStroke();
    fill(255, 220, 240, 150 + 80 * Math.sin(frameCount * 0.4));
    circle(16 * t, 0, 10 * t);
    stroke(255, 240, 120);
    strokeWeight(2 * t);
    noFill();
    for (const s of [-1, 1]) {
      const j = Math.sin(frameCount * 0.6 + s) * 2 * t;
      beginShape();
      vertex(-4 * t, s * 8 * t);
      vertex(2 * t, s * (13 * t + j));
      vertex(6 * t, s * 8 * t);
      vertex(12 * t, s * (13 * t - j));
      endShape();
    }
  }

  tirer(cible, entites) {
    const touches = [cible];
    let degats = this.degatsEffectifs;
    cible.recevoirDegats(degats);
    while (touches.length < this.rebonds) {
      const courant = touches[touches.length - 1];
      let suivant = null;
      let distanceMin = PORTEE_REBOND;
      for (const e of entites) {
        if (!(e instanceof Ennemi) || e.estMort || touches.includes(e)) continue;
        const d = dist(courant.x, courant.y, e.x, e.y);
        if (d < distanceMin) {
          distanceMin = d;
          suivant = e;
        }
      }
      if (suivant === null) break;
      degats *= PERTE_REBOND;
      suivant.recevoirDegats(degats);
      touches.push(suivant);
    }
    const points = [{ x: this.x, y: this.y }, ...touches.map((e) => ({ x: e.x, y: e.y }))];
    entites.push(new Eclair(points, this.couleur));
  }
}
