import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import Eclair from './Eclair.js';
import { plat, volume, trait, boite, cercle, ovale, halo, sprite } from './Art.js';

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

  // Bobine électrique : deux fourches et un orbe
  peindreTete(c, niveau, elite) {
    for (const s of [-1, 1]) {
      trait(c, [[2, s * 8], [13, s * 11], [22, s * 5]], [196, 206, 232], 4, 1.8);
      plat(c, cercle(22, s * 5, 2.8), '#fff08a', 1.4);
    }
    for (const x of [-12, -8]) volume(c, ovale(x, 0, 3.4, 10), [196, 140, 80], x, 0, 8, 1.5);
    this.peindreDome(c, 10.5, niveau, elite);
    volume(c, cercle(15, 0, elite ? 5.5 : 4.2), [255, 190, 225], 15, 0, 5, 1.6);
  }

  animer(ctx, recul) {
    super.animer(ctx, recul);
    halo(ctx, 16, 0, 9 + 3 * Math.sin(frameCount * 0.35), this.couleur, 0.65);
    if ((frameCount + Math.floor(this.x)) % 9 < 3) {
      const j = Math.sin(frameCount * 2.3) * 3;
      trait(ctx, [[22, -5], [19, j], [23, -j], [22, 5]], '#fff6c0', 1.3);
    }
  }

  // Élite : arcs électriques qui crépitent sur les côtés
  dessinerElite(t) {
    const ctx = drawingContext;
    for (const s of [-1, 1]) {
      const j = Math.sin(frameCount * 0.6 + s) * 2 * t;
      trait(ctx, [[-4 * t, s * 12 * t], [2 * t, s * (17 * t + j)], [6 * t, s * 12 * t], [12 * t, s * (17 * t - j)]], '#fff078', 2 * t, 0.8);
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
