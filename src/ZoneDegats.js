import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import { halo } from './Art.js';

const DUREE = 240; // frames (4 s à vitesse x1)
const DELAI_TICK = 15; // frames entre deux ticks de dégâts
const DEGATS_FIXES = 4; // par tick
const POURCENT_PV = 0.01; // + 1 % des PV max de l'ennemi par tick (reste utile en fin de partie)

// Zone de dégâts temporaire (laissée par l'obus de la base) : brûle les ennemis qui restent dedans.
export default class ZoneDegats extends Entite {
  static RAYON = 90; // zone un peu plus large
  #age = 0; // [POO] Âge privé

  constructor(x, y) {
    super(x, y, 0, 0, ZoneDegats.RAYON);
  }

  mettreAJour(entites) {
    if (this.#age % DELAI_TICK === 0) {
      for (const entite of entites) {
        if (!(entite instanceof Ennemi) || entite.estMort) continue;
        if (dist(this.x, this.y, entite.x, entite.y) <= this.rayon + entite.rayon) {
          entite.recevoirDegats(DEGATS_FIXES + POURCENT_PV * entite.pvMax);
        }
      }
    }
    if (++this.#age >= DUREE) this.detruire();
  }

  // Sol en fusion : cratère incandescent, flammèches et bord qui rougeoie
  afficher() {
    const ctx = drawingContext;
    const vie = 1 - this.#age / DUREE;
    const R = this.rayon;
    ctx.save();
    ctx.fillStyle = 'rgba(40,10,20,' + 0.35 * vie + ')';
    ctx.beginPath();
    ctx.arc(this.x, this.y, R, 0, Math.PI * 2);
    ctx.fill();
    halo(ctx, this.x, this.y, R * 1.25, [255, 120, 30], (0.45 + 0.08 * Math.sin(frameCount * 0.4)) * vie);
    ctx.strokeStyle = 'rgba(255,185,80,' + (0.3 + 0.6 * vie) + ')';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 9]);
    ctx.lineDashOffset = -frameCount * 0.8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    for (let k = 0; k < 11; k++) {
      const v = (frameCount * 0.03 + k * 0.37) % 1;
      const a = k * 2.4;
      const d = R * (0.15 + ((k * 7) % 11) / 14);
      const x = this.x + Math.cos(a) * d;
      const y = this.y + Math.sin(a) * d - v * 22;
      halo(ctx, x, y, (1 - v) * 11 + 2, [255, 130, 30], (1 - v) * vie);
      halo(ctx, x, y, (1 - v) * 4, [255, 235, 140], (1 - v) * vie);
    }
  }
}
