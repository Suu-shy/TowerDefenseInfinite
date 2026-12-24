import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import { plat, volume, poly, cercle, reguliers, halo } from './Art.js';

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

  // Pas de cible : le soutien reste immobile, son champ de givre respire
  afficher() {
    const ctx = drawingContext;
    halo(ctx, this.x, this.y, this.rayon * 2.6, [110, 190, 255], 0.3 + 0.14 * Math.sin(frameCount * 0.08));
    for (let k = 0; k < 4; k++) {
      const a = frameCount * 0.015 + k * 1.57 + this.x;
      const d = this.rayon + 11 + 3 * Math.sin(frameCount * 0.05 + k);
      plat(ctx, reguliers(this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, 3, 4), '#e2f6ff', 1);
    }
    super.afficher();
  }

  dessinerTriangle(x, y, angle, taille) {
    super.dessinerTriangle(x, y, 0, taille, 0);
  }

  // Un cristal de glace planté au centre
  peindreTete(c, niveau, elite) {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 2;
      const l = k % 2 ? 13 + niveau : 17 + niveau;
      volume(c, poly([[Math.cos(a - 0.5) * 7, Math.sin(a - 0.5) * 7], [Math.cos(a) * l, Math.sin(a) * l], [Math.cos(a + 0.5) * 7, Math.sin(a + 0.5) * 7]]), this.couleur, Math.cos(a) * 9, Math.sin(a) * 9, 7, 1.6);
    }
    volume(c, reguliers(0, 0, 9, 6, -Math.PI / 2), [185, 232, 255], 0, 0, 9, 1.8);
    plat(c, poly([[-4, -2], [-1, -6], [2, -4], [-2, 1]]), 'rgba(255,255,255,0.85)', 0);
    if (elite) plat(c, reguliers(1, 1, 3.5, 5), '#ffd84a', 1.2);
  }

  animer(ctx) {
    halo(ctx, 0, 0, 13 + 2 * Math.sin(frameCount * 0.1), [180, 235, 255], 0.4);
  }

  dessinerElite(t) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + frameCount * 0.01;
      halo(drawingContext, Math.cos(a) * 21 * t, Math.sin(a) * 21 * t, 3.5 * t, [220, 245, 255], 1);
    }
  }
}
