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
  }

  get rebonds() {
    return this.estElite ? 6 : 3; // nombre total d'ennemis touchés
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

  // Arme : bobine Tesla à deux (puis trois) pointes, orbe d'énergie et petits arcs électriques
  dessinerArme() {
    const n = this.niveau;
    const L = this.longueur;
    const W = this.largeur;
    const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.25);
    const bout = L * 0.5 + 4;
    const pointes = n >= 2 ? [-1, 0, 1] : [-1, 1];
    noFill();
    stroke(205, 210, 220);
    strokeWeight(2);
    for (const s of pointes) {
      line(L * 0.12, s * W * 0.14, bout + 2, s * W * 0.3);
      if (s !== 0) {
        stroke(255, 255, 255);
        strokeWeight(1.4);
        point(bout + 2, s * W * 0.3); // pointe métallique brillante
        stroke(205, 210, 220);
        strokeWeight(2);
      }
    }
    // Orbe d'énergie
    const r = 3.4 + n * 0.5 + this.recul * 3 + pulse;
    noStroke();
    fill(...this.couleur, 60);
    circle(bout - 2, 0, r * 3);
    fill(...this.couleur, 150);
    circle(bout - 2, 0, r * 1.7);
    fill(255, 255, 255, 240);
    circle(bout - 2, 0, r * 0.8);
    // Arcs entre les pointes (scintillent)
    stroke(255, 255, 255, 170 + 80 * pulse);
    strokeWeight(1);
    noFill();
    for (let i = 0; i < pointes.length - 1; i++) {
      const y1 = pointes[i] * W * 0.3;
      const y2 = pointes[i + 1] * W * 0.3;
      beginShape();
      vertex(bout + 2, y1);
      vertex(bout + 6 + Math.random() * 3, (y1 + y2) / 2 + (Math.random() - 0.5) * 5);
      vertex(bout + 2, y2);
      endShape();
    }
    if (this.recul > 0.5) {
      stroke(...this.couleur, 255 * this.recul);
      strokeWeight(2);
      line(bout, 0, bout + 14 * this.recul, (Math.random() - 0.5) * 12);
    }
  }
}
