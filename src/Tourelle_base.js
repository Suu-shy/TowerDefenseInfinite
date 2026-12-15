import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Projectile from './Projectile.js';
import Son from './Son.js';

// Classe MÈRE de tout ce qui tire (Base et Tourelle) : évite de dupliquer le code de tir.
export default class Tireur extends Entite {
  constructor(x, y, rayon, portee, cadence, degats) {
    super(x, y, 0, 0, rayon);
    this.portee = portee;
    this.cadence = cadence; // nombre de frames entre deux tirs
    this.degats = degats;
    this.recharge = 0;
    this.angle = 0;
    this.recul = [0, 0]; // recul visuel de chaque canon (1 = vient de tirer)
    this.secondTir = null; // tir différé du deuxième canon : { cible, delai }
    this.sonTir = 'canon'; // nom du son joué à chaque tir (voir Son.js)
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

  // Redéfinis par Tourelle (surchauffe, Monde 2)
  get peutTirer() {
    return true;
  }

  apresTir() {}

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
    this.recul[0] *= 0.85;
    this.recul[1] *= 0.85;
    if (this.secondTir && --this.secondTir.delai <= 0) {
      const { cible: prevue } = this.secondTir;
      this.secondTir = null;
      const c = prevue.estMort ? this.trouverCible(entites) : prevue;
      if (c) {
        entites.push(this.creerProjectile(c));
        this.recul[1] = 1; // le 2e canon tire APRÈS le premier
        Son.jouer(this.sonTir);
      }
    }
    const cible = this.trouverCible(entites);
    if (cible === null) return;
    this.angle = Math.atan2(cible.y - this.y, cible.x - this.x);
    if (this.recharge === 0 && this.peutTirer) {
      this.tirer(cible, entites);
      Son.jouer(this.sonTir);
      this.recharge = this.cadenceEffective;
      this.apresTir();
    }
  }

  // Redéfinis par les filles pour ajouter des capacités (zone, critique, double tir...)
  creerProjectile(cible) {
    return new Projectile(this.x, this.y, cible, this.degatsEffectifs, this.couleurProjectile);
  }

  tirer(cible, entites) {
    entites.push(this.creerProjectile(cible));
    this.recul[0] = 1;
  }

  // Deuxième canon : tir décalé de `delai` frames (les canons tirent l'un après l'autre)
  planifierSecondTir(cible, delai = 9) {
    this.secondTir = { cible, delai };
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
