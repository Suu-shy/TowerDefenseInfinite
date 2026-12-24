import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import Onde from './Onde.js';

// Fille n°5 : tourelle FINALE (seulement 4 exemplaires). Pas de projectile : une onde de choc blesse
// TOUS les ennemis à portée. Débloquée quand tout le reste est acheté.
export default class TourelleNova extends Tourelle {
  constructor(x, y) {
    super(x, y, 'Nova', 400, 18, 170, 90, 14);
    this.couleur = [255, 175, 50];
    this.longueur = 24;
    this.largeur = 30;
    this.maximum = 4;
    this.rayonAnneau = 335;
    this.prixZone = 3000;
    this.exigeTout = true; // zone accessible seulement quand tous les autres types sont complets
    this.capacite = 'Onde : ralentit de 50 %';
    this.sonTir = 'nova';
    this.viseUneCible = false;
  }

  tirer(cible, entites) {
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      if (dist(this.x, this.y, e.x, e.y) > this.portee) continue;
      e.recevoirDegats(this.degatsEffectifs);
      if (this.estElite) e.ralentir();
    }
    entites.push(new Onde(this.x, this.y, this.portee, this.couleur));
    this.recul[0] = 1;
  }

  // Élite : anneau lumineux autour de la tourelle
  dessinerElite(t) {
    noFill();
    stroke(255, 235, 150, 180 + 70 * Math.sin(frameCount * 0.3));
    strokeWeight(2 * t);
    circle(0, 0, 38 * t);
  }
}
