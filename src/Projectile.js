import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Particule from './Particule.js';
import Son from './Son.js';
import Qualite from './Qualite.js';
import { plat, trait, cercle, halo, teinter, rgb } from './Art.js';

// Projectile à tête chercheuse : il suit sa cible jusqu'à l'impact.
export default class Projectile extends Entite {
  constructor(x, y, cible, degats, couleur = [255, 225, 90]) {
    super(x, y, 0, 0, 4);
    this.cible = cible;
    this.degats = degats;
    this.vitesse = 7;
    this.couleur = couleur;
    this.rayonZone = 0; // > 0 : l'impact blesse aussi les ennemis proches (à partZone x dégâts)
    this.partZone = 0.5;
    this.ralentit = false; // true : ralentit la cible touchée
    this.vitesseRalenti = 0.5; // part de vitesse conservée par la cible ralentie
    this.marque = false; // true : marque la cible touchée (+20 % de dégâts subis)
    this.brule = 0; // > 0 : enflamme la cible (dégâts par tick, ignorent l'armure)
  }

  mettreAJour(entites) {
    // Cible déjà morte (tuée par un autre projectile) : on disparaît
    if (this.cible.estMort) {
      this.detruire();
      return;
    }
    const distance = dist(this.x, this.y, this.cible.x, this.cible.y);
    if (distance <= this.vitesse + this.cible.rayon) {
      this.#toucher(entites);
      return;
    }
    this.vx = ((this.cible.x - this.x) / distance) * this.vitesse;
    this.vy = ((this.cible.y - this.y) / distance) * this.vitesse;
    this.deplacer();
  }

  #toucher(entites) {
    this.cible.recevoirDegats(this.degats);
    Son.jouer(this.rayonZone > 0 ? 'explosion' : 'impact');
    if (this.ralentit) this.cible.ralentir(this.vitesseRalenti);
    if (this.marque) this.cible.marquer();
    if (this.brule > 0) this.cible.enflammer(this.brule);
    if (this.rayonZone > 0) {
      for (const entite of entites) {
        if (!(entite instanceof Ennemi) || entite.estMort || entite === this.cible) continue;
        if (dist(this.cible.x, this.cible.y, entite.x, entite.y) <= this.rayonZone) {
          entite.recevoirDegats(this.degats * this.partZone);
        }
      }
      const nb = Qualite.particules(8);
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2;
        entites.push(new Particule(this.cible.x, this.cible.y, Math.cos(a) * 1.8, Math.sin(a) * 1.8, 14, [255, 170, 60]));
      }
    }
    this.detruire();
  }

  // Bille lumineuse et sa traînée
  afficher() {
    const ctx = drawingContext;
    const r = this.rayon;
    const v = Math.hypot(this.vx, this.vy) || 1;
    const dx = this.vx / v;
    const dy = this.vy / v;
    const [cr, cg, cb] = this.couleur;
    if (this.vx || this.vy) {
      trait(ctx, [[this.x - dx * r * 4.5, this.y - dy * r * 4.5], [this.x, this.y]], rgb([cr, cg, cb], 0.28), r * 1.3);
      trait(ctx, [[this.x - dx * r * 2.2, this.y - dy * r * 2.2], [this.x, this.y]], rgb([cr, cg, cb], 0.55), r * 1.5);
    }
    halo(ctx, this.x, this.y, r * 2.8, this.couleur, 0.65);
    plat(ctx, cercle(this.x, this.y, r), this.couleur, 1.3);
    plat(ctx, cercle(this.x - r * 0.25, this.y - r * 0.25, r * 0.4), '#ffffff', 0);
  }
}
