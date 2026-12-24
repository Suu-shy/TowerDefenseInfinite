import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Particule from './Particule.js';
import Qualite from './Qualite.js';
import { plat, volume, trait, cercle, boite, ombre, jauge, ENCRE } from './Art.js';

const VITESSE = 2.2;
const PV = 22;
const DELAI_COUP = 28; // frames entre deux coups donnés
const DELAI_BLESSURE = 30; // frames entre deux blessures reçues
const DEGATS_COUP = 3; // + 1,5 % des PV max de l'ennemi (reste utile en fin de partie)

// Petit soldat envoyé par la base améliorée : fonce sur l'ennemi le plus proche, le frappe et le ralentit.
// Les ennemis ne le visent pas, mais le blessent quand ils le touchent ; à 0 PV il meurt.
export default class Soldat extends Entite {
  #pv = PV; // [POO] PV privés : seule recevoirDegats() les modifie
  #coup = 0;
  #blessure = 0;

  constructor(x, y, baseX, baseY) {
    super(x, y, 0, 0, 7);
    this.pvMax = PV;
    this.baseX = baseX;
    this.baseY = baseY;
  }

  get pv() {
    return this.#pv;
  }

  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
    this.#pv = Math.max(0, this.#pv - degats);
    if (this.#pv === 0) this.detruire();
  }

  mettreAJour(entites) {
    let cible = null;
    let distanceMin = Infinity;
    let subis = 0;
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      const d = dist(this.x, this.y, e.x, e.y);
      if (d < distanceMin) {
        distanceMin = d;
        cible = e;
      }
      if (d <= this.rayon + e.rayon + 1) {
        e.ralentir(); // le soldat bloque le passage
        subis += e.degats * 2;
      }
    }
    // Retour vers la base quand il n'y a plus personne à frapper
    const but = cible ?? { x: this.baseX, y: this.baseY, rayon: 45 };
    const d = dist(this.x, this.y, but.x, but.y);
    if (d > this.rayon + but.rayon) {
      this.x += ((but.x - this.x) / d) * VITESSE;
      this.y += ((but.y - this.y) / d) * VITESSE;
      this.face = but.x >= this.x ? 1 : -1;
    }
    if (cible !== null && distanceMin <= this.rayon + cible.rayon + 1 && --this.#coup <= 0) {
      cible.recevoirDegats(DEGATS_COUP + 0.015 * cible.pvMax);
      this.#coup = DELAI_COUP;
    }
    if (subis > 0 && --this.#blessure <= 0) {
      this.recevoirDegats(subis);
      this.#blessure = DELAI_BLESSURE;
    }
    if (this.estMort) {
      const nb = Qualite.particules(6);
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2;
        entites.push(new Particule(this.x, this.y, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 16, [240, 240, 240]));
      }
    }
  }

  // Bonhomme filaire : tête, corps, bras et jambes qui s'agitent
  // Petit chevalier : casque, cape verte et épée qui s'agite
  afficher() {
    const ctx = drawingContext;
    const pas = Math.sin(frameCount * 0.5 + this.baseX + this.x) * 3;
    const s = this.face ?? 1;
    const x = this.x;
    const y = this.y;
    ombre(ctx, x, y + 10, 10, 4);
    trait(ctx, [[x - 3, y + 4], [x - 3 - pas, y + 10]], '#4a3a6a', 3, 1);
    trait(ctx, [[x + 3, y + 4], [x + 3 + pas, y + 10]], '#4a3a6a', 3, 1);
    volume(ctx, boite(x - 6, y - 5, 12, 11, 4), [70, 205, 140], x, y, 8, 1.6);
    volume(ctx, cercle(x, y - 9, 6), [205, 214, 235], x, y - 9, 6, 1.6);
    plat(ctx, boite(x - 1 + s * 1, y - 10, 5 * s, 2.5, 1), ENCRE, 0);
    trait(ctx, [[x + s * 7, y + 1], [x + s * (13 + pas * 0.4), y - 9 + pas]], '#f4f7ff', 2.4, 1.2);
    trait(ctx, [[x + s * 5, y - 1], [x + s * 10, y + 2]], '#ffc94a', 2.4, 1);
    plat(ctx, cercle(x - s * 6, y + 1, 4.5), '#ffc94a', 1.4);
    if (this.#pv < PV) jauge(ctx, x - 8, y - 21, 16, 3, this.#pv / PV, '#7be86a');
  }
}
