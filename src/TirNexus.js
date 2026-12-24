import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Eclair from './Eclair.js';
import Son from './Son.js';
import { plat, trait, cercle, reguliers, halo, rgb } from './Art.js';

const RAYON_REBOND = 120; // distance max entre deux rebonds de l'arc électrique
const PART_REBOND = 0.5; // un rebond fait 50 % des dégâts

// Tir du Nexus (Monde 3) : tête chercheuse comme Projectile, mais avec critique, perforation (ignore une part de
// l'armure) et arc électrique qui rebondit d'ennemi en ennemi.
export default class TirNexus extends Entite {
  constructor(x, y, cible, degats, { crit = false, perce = 0, rebonds = 0, couleur = [120, 230, 255] } = {}) {
    super(x, y, 0, 0, crit ? 6 : 4);
    this.cible = cible;
    this.degats = degats;
    this.vitesse = 8;
    this.crit = crit;
    this.perce = perce;
    this.rebonds = rebonds;
    this.couleur = crit ? [255, 215, 80] : couleur;
  }

  mettreAJour(entites) {
    if (this.cible.estMort) {
      this.detruire();
      return;
    }
    const d = dist(this.x, this.y, this.cible.x, this.cible.y);
    if (d <= this.vitesse + this.cible.rayon) {
      this.#toucher(entites);
      return;
    }
    this.vx = ((this.cible.x - this.x) / d) * this.vitesse;
    this.vy = ((this.cible.y - this.y) / d) * this.vitesse;
    this.deplacer();
  }

  // Une part des dégâts ignore l'armure (comme la brûlure du Monde 2), le reste la subit normalement
  #frapper(ennemi, degats) {
    if (this.perce > 0) {
      ennemi.recevoirDegats(degats * this.perce, true);
      ennemi.recevoirDegats(degats * (1 - this.perce));
    } else {
      ennemi.recevoirDegats(degats);
    }
  }

  #toucher(entites) {
    this.#frapper(this.cible, this.degats);
    Son.jouer(this.crit ? 'critique' : 'impact');
    if (this.rebonds > 0) this.#arc(entites);
    this.detruire();
  }

  // Arc électrique : saute vers l'ennemi non touché le plus proche, jusqu'à `rebonds` fois
  #arc(entites) {
    const touches = new Set([this.cible]);
    const points = [{ x: this.cible.x, y: this.cible.y }];
    let courant = this.cible;
    for (let i = 0; i < this.rebonds; i++) {
      let suivant = null;
      let distanceMin = RAYON_REBOND;
      for (const e of entites) {
        if (!(e instanceof Ennemi) || e.estMort || touches.has(e)) continue;
        const d = dist(courant.x, courant.y, e.x, e.y);
        if (d < distanceMin) {
          distanceMin = d;
          suivant = e;
        }
      }
      if (suivant === null) break;
      this.#frapper(suivant, this.degats * PART_REBOND);
      touches.add(suivant);
      points.push({ x: suivant.x, y: suivant.y });
      courant = suivant;
    }
    if (points.length > 1) {
      entites.push(new Eclair(points, [150, 190, 255]));
      Son.jouer('arc');
    }
  }

  afficher() {
    const ctx = drawingContext;
    const r = this.rayon;
    const v = Math.hypot(this.vx, this.vy) || 1;
    if (this.vx || this.vy) trait(ctx, [[this.x - (this.vx / v) * r * 5, this.y - (this.vy / v) * r * 5], [this.x, this.y]], rgb(this.couleur, 0.45), r * 1.2);
    halo(ctx, this.x, this.y, r * 3, this.couleur, 0.8);
    if (this.crit) plat(ctx, reguliers(this.x, this.y, r * 1.3, 4, frameCount * 0.3), this.couleur, 1.3);
    else plat(ctx, cercle(this.x, this.y, r), this.couleur, 1.2);
    plat(ctx, cercle(this.x, this.y, r * 0.45), '#ffffff', 0);
  }
}
