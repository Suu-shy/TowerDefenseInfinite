import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import Onde from './Onde.js';
import { plat, volume, cercle, reguliers, poly, halo } from './Art.js';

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

  // Pas de canon : elle ne s'oriente vers personne et ne recule pas
  dessinerTriangle(x, y, angle, taille, recul = 0) {
    super.dessinerTriangle(x, y, 0, taille * (1 + recul * 0.12), 0);
  }

  // Réacteur : une couronne d'émetteurs autour d'un soleil (ne vise personne)
  peindreTete(c, niveau, elite) {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      volume(c, poly([[dx * 8 - dy * 5, dy * 8 + dx * 5], [dx * 19 - dy * 3, dy * 19 + dx * 3], [dx * 19 + dy * 3, dy * 19 - dx * 3], [dx * 8 + dy * 5, dy * 8 - dx * 5]]), [120, 96, 150], dx * 14, dy * 14, 8, 1.8);
      plat(c, cercle(dx * 17.5, dy * 17.5, 2.2), '#ffe27a', 1);
    }
    volume(c, cercle(0, 0, 13), this.couleur, 0, 0, 13, 2.2);
    if (niveau >= 3) plat(c, reguliers(0, 0, 9.5, 6), 'rgba(255,245,200,0.55)', 0);
    volume(c, cercle(0, 0, 6 + niveau * 0.3), [255, 230, 130], 0, 0, 7, 1.6);
    if (elite) plat(c, reguliers(0, 0, 4, 5), '#ffffff', 1.2);
  }

  animer(ctx, recul) {
    const charge = 1 - Math.min(1, this.recharge / Math.max(1, this.cadenceEffective));
    halo(ctx, 0, 0, 8 + 15 * charge + 10 * recul, [255, 190, 70], 0.35 + 0.45 * charge);
  }

  // Élite : anneau de flammèches en orbite
  dessinerElite(t) {
    for (let k = 0; k < 5; k++) {
      const a = frameCount * 0.04 + (k * Math.PI * 2) / 5;
      halo(drawingContext, Math.cos(a) * 21 * t, Math.sin(a) * 21 * t, 5.5 * t, [255, 220, 110], 1);
    }
  }
}
