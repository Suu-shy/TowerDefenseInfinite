import { halo, rgb, ENCRE } from './Art.js';

const RAYON_CLIC = 18; // zone cliquable autour du centre de l'emplacement

// Un emplacement prédéfini sur un anneau autour de la base : une seule tourelle peut y être posée.
// `indexType` = index du type de tourelle autorisé (position dans le catalogue de Jeu).
export default class Emplacement {
  #occupe = false; // [POO] Privé : seule occuper() peut le passer à true

  constructor(x, y, indexType) {
    this.x = x;
    this.y = y;
    this.indexType = indexType;
  }

  get occupe() {
    return this.#occupe;
  }

  occuper() {
    this.#occupe = true;
  }

  liberer() {
    this.#occupe = false; // revente d'une tourelle
  }

  // (x, y) = position de la souris dans le monde du jeu
  estSurvole(x, y) {
    return dist(x, y, this.x, this.y) <= RAYON_CLIC;
  }

  // `actif` = type actuellement choisi dans le menu ; `survole` = sous la souris
  // `actif` = type actuellement choisi dans le menu ; `survole` = sous la souris
  afficher(couleur, actif, survole) {
    if (this.#occupe) return;
    const ctx = drawingContext;
    const r = survole ? 13 : actif ? 9.5 : 6.5;
    ctx.save();
    if (survole) halo(ctx, this.x, this.y, 24, couleur, 0.65);
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fillStyle = actif || survole ? 'rgba(20,12,40,0.55)' : 'rgba(20,12,40,0.3)';
    ctx.fill();
    ctx.lineWidth = actif || survole ? 2 : 1.3;
    ctx.strokeStyle = rgb(couleur, actif || survole ? 0.95 : 0.45);
    if (!survole) ctx.setLineDash([4, 3]);
    if (actif) ctx.lineDashOffset = -frameCount * 0.25;
    ctx.stroke();
    if (actif || survole) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(this.x - 3.5, this.y);
      ctx.lineTo(this.x + 3.5, this.y);
      ctx.moveTo(this.x, this.y - 3.5);
      ctx.lineTo(this.x, this.y + 3.5);
      ctx.stroke();
    }
    ctx.restore();
  }
}
