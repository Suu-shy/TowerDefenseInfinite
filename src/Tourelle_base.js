import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Projectile from './Projectile.js';

// Classe MÈRE de tout ce qui tire (Base et Tourelle) : évite de dupliquer le code de tir.
export default class Tireur extends Entite {
  constructor(x, y, rayon, portee, cadence, degats) {
    super(x, y, 0, 0, rayon);
    this.portee = portee;
    this.cadence = cadence; // nombre de frames entre deux tirs
    this.degats = degats;
    this.recharge = 0;
    this.angle = 0;
  }

  // Redéfinis par Tourelle (Overcharge) : valeurs réellement utilisées au tir
  get cadenceEffective() {
    return this.cadence;
  }

  get degatsEffectifs() {
    return this.degats;
  }

  get couleurProjectile() {
    return undefined; // = couleur par défaut du projectile
  }

  // Ennemi vivant le plus proche dans la portée (null si aucun)
  trouverCible(entites, exclue = null) {
    let plusProche = null;
    let distanceMin = this.portee;
    for (const entite of entites) {
      if (!(entite instanceof Ennemi) || entite.estMort || entite === exclue) continue;
      const distance = dist(this.x, this.y, entite.x, entite.y);
      if (distance <= distanceMin) {
        distanceMin = distance;
        plusProche = entite;
      }
    }
    return plusProche;
  }

  mettreAJour(entites) {
    this.recharge = Math.max(0, this.recharge - 1);
    const cible = this.trouverCible(entites);
    if (cible === null) return;
    this.angle = Math.atan2(cible.y - this.y, cible.x - this.x);
    if (this.recharge === 0) {
      this.tirer(cible, entites);
      this.recharge = this.cadenceEffective;
    }
  }

  // Redéfinis par les filles pour ajouter des capacités (zone, critique, double tir...)
  creerProjectile(cible) {
    return new Projectile(this.x, this.y, cible, this.degatsEffectifs, this.couleurProjectile);
  }

  tirer(cible, entites) {
    entites.push(this.creerProjectile(cible));
  }

  // (x, y) = position de la souris dans le monde du jeu
  estSurvole(x, y) {
    return dist(x, y, this.x, this.y) <= this.rayon + 4;
  }

  afficherPortee() {
    fill(255, 255, 255, 10);
    stroke(255, 255, 255, 110);
    strokeWeight(1);
    circle(this.x, this.y, this.portee * 2);
  }
}
