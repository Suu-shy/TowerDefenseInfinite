import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Son from './Son.js';
import { plat, volume, trait, oeil, cercle, ovale, poly, boite, reguliers, halo, sprite, ombre, ENCRE } from './Art.js';

const PAS = [0, 1, 0, -1];

// Monde 3 : le Nexus est attaqué par des « bugs » du réseau.
//   Glitch     : petit, très rapide (rafales)
//   Bloc       : lent, armuré
//   Artilleur  : s'arrête LOIN de la base et la bombarde : il faut de la portée, des drones, des soldats ou la frappe orbitale
//   Essaim     : éclate en 3 Glitch à sa mort
//   Gardien    : boss, invoque des Glitch
//   Architecte : boss final, invoque des Artilleurs

const DISTANCE_ARTILLEUR = 215; // plus loin que la portée de départ du Nexus (160 px) : acheter de la portée devient vital
const DELAI_TIR_ARTILLEUR = 90; // frames entre deux tirs

function trouverBase(entites) {
  return entites.find((e) => e.estBase) ?? null;
}

// Tir visuel de l'Artilleur : il voyage jusqu'à la base, qui encaisse à l'arrivée
class TirEnnemi extends Entite {
  constructor(x, y, base, degats) {
    super(x, y, 0, 0, 4);
    this.base = base;
    this.degats = degats;
  }

  mettreAJour() {
    const d = dist(this.x, this.y, this.base.x, this.base.y);
    if (d <= 8 + this.base.rayon) {
      this.base.recevoirDegats(this.degats);
      this.detruire();
      return;
    }
    this.vx = ((this.base.x - this.x) / d) * 6;
    this.vy = ((this.base.y - this.y) / d) * 6;
    this.deplacer();
  }

  afficher() {
    const ctx = drawingContext;
    const a = Math.atan2(this.vy, this.vx);
    for (let k = 3; k >= 1; k--) halo(ctx, this.x - Math.cos(a) * k * 6, this.y - Math.sin(a) * k * 6, 8 - k, [255, 110, 40], 0.7 - k * 0.15);
    halo(ctx, this.x, this.y, 13, [255, 130, 50], 0.9);
    plat(ctx, cercle(this.x, this.y, 4), '#ffe2a8', 1.4);
  }
}

// Le glitch : petit carré qui vibre, très rapide.
export class Glitch extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.5, 20 * facteur, 9);
    this.recompense = Math.round(9 * facteur ** 0.15);
    this.degats = 1;
  }

  get teinte() {
    return [80, 225, 235];
  }

  get flotte() {
    return true;
  }

  get rythme() {
    return 0.16;
  }

  // Le glitch : un cube d'écran qui déraille
  peindre(c, r, image) {
    const t = r * 1.75;
    const d = [[-4, 1], [3, -2], [-2, -3], [4, 2]][image];
    plat(c, boite(-t / 2 + d[0], -t / 2 + d[1], t, t, 3), 'rgba(255,60,190,0.75)', 0);
    volume(c, boite(-t / 2, -t / 2, t, t, 3), this.teinte, 0, 0, r);
    plat(c, boite(-r * 0.2, -r * 0.34, r * 0.3, r * 0.42, 0), ENCRE, 0);
    plat(c, boite(r * 0.34, -r * 0.34, r * 0.3, r * 0.42, 0), ENCRE, 0);
    plat(c, boite(-r * 0.18, -r * 0.3, r * 0.13, r * 0.13, 0), '#ffffff', 0);
    plat(c, boite(r * 0.36, -r * 0.3, r * 0.13, r * 0.13, 0), '#ffffff', 0);
    trait(c, [[-r * 0.3, r * 0.42], [-r * 0.05, r * 0.3], [r * 0.2, r * 0.46], [r * 0.45, r * 0.3], [r * 0.66, r * 0.42]], ENCRE, 1.6);
    plat(c, boite(-t / 2 - r * 0.55 + d[1], -r * 0.1 + d[0], r * 0.34, r * 0.34, 0), '#50ebeb', 1);
  }
}

// Le bloc : lent, gros, armuré. L'armure punit les tirs faibles (et la Perforation la contourne).
export class Bloc extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur, numero = 1) {
    super(x, y, cibleX, cibleY, 0.65, 120 * facteur, 17);
    this.recompense = Math.round(24 * facteur ** 0.15);
    this.degats = 3;
    this.armure = 2 + 0.3 * numero;
  }

  get teinte() {
    return [135, 105, 215];
  }

  get rythme() {
    return 0.05;
  }

  // Le bloc : cube blindé vu de trois quarts
  peindre(c, r, image) {
    for (const s of [-1, 1]) volume(c, boite(s * r * 0.5 - r * 0.22, r * 0.62 - Math.max(0, s * PAS[image]) * r * 0.16, r * 0.44, r * 0.38, 3), [66, 50, 116], s * r * 0.5, r * 0.75, r * 0.3, 1.6);
    plat(c, poly([[-r, -r * 0.55], [-r * 0.55, -r], [r, -r], [r * 0.62, -r * 0.55]]), '#bfa8ff', 2);
    plat(c, poly([[r * 0.62, -r * 0.55], [r, -r], [r, r * 0.4], [r * 0.62, r * 0.8]]), '#5a43a0', 2);
    volume(c, boite(-r, -r * 0.55, r * 1.62, r * 1.35, 4), this.teinte, -r * 0.2, r * 0.1, r);
    plat(c, boite(-r * 0.62, -r * 0.24, r * 0.98, r * 0.46, 4), '#1f1440', 1.8);
    plat(c, boite(-r * 0.34, -r * 0.12, r * 0.24, r * 0.2, 2), '#ff70d8', 0);
    plat(c, boite(r * 0.06, -r * 0.12, r * 0.24, r * 0.2, 2), '#ff70d8', 0);
    for (const x of [-0.8, 0.42]) for (const y of [-0.38, 0.62]) plat(c, cercle(r * x, r * y, r * 0.08), '#e4dcff', 1);
    trait(c, [[-r * 0.5, r * 0.45], [r * 0.24, r * 0.45]], 'rgba(30,20,60,0.5)', 2.4);
  }
}

// L'artilleur : avance puis s'arrête à DISTANCE_ARTILLEUR de la base et tire dessus à distance.
export class Artilleur extends Ennemi {
  #delai = DELAI_TIR_ARTILLEUR;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.8, 75 * facteur, 13);
    this.recompense = Math.round(32 * facteur ** 0.15);
    this.degats = 3;
    this.enPosition = false;
  }

  mettreAJour(entites) {
    const base = trouverBase(entites);
    if (base !== null && !this.enPosition && dist(this.x, this.y, base.x, base.y) <= DISTANCE_ARTILLEUR) {
      this.enPosition = true;
      this.vx = 0;
      this.vy = 0;
    }
    this.deplacer(); // gère aussi le ralentissement et la brûlure
    if (!this.enPosition || base === null || --this.#delai > 0) return;
    this.#delai = DELAI_TIR_ARTILLEUR;
    entites.push(new TirEnnemi(this.x, this.y, base, this.degats));
    Son.jouer('tirEnnemi');
  }

  get teinte() {
    return [230, 115, 50];
  }

  get marge() {
    return 2.3;
  }

  // L'artilleur : trépied surmonté d'un canon pointé vers la base
  peindre(c, r, image) {
    const pas = PAS[image] * r * 0.16;
    for (const [x, d] of [[-0.8, pas], [0.05, -pas], [0.85, pas]]) trait(c, [[x * r * 0.45, r * 0.15], [x * r + d, r * 0.55], [x * r * 0.9 + d, r * 1.02]], [96, 66, 96], r * 0.2, 1.4);
    trait(c, [[r * 0.1, -r * 0.45], [r * 1.35, -r * 0.82]], [80, 66, 110], r * 0.5, 1.8);
    plat(c, ovale(r * 1.38, -r * 0.83, r * 0.16, r * 0.3, -0.28), '#ffb13d', 1.6);
    volume(c, (ctx) => {
      ctx.moveTo(-r * 0.95, r * 0.36);
      ctx.bezierCurveTo(-r * 0.95, -r * 1.15, r * 0.95, -r * 1.15, r * 0.95, r * 0.36);
      ctx.closePath();
    }, this.teinte, 0, -r * 0.1, r);
    oeil(c, r * 0.3, -r * 0.14, r * 0.34, '#b33a12');
  }

  animer(ctx, x, y, r) {
    if (!this.enPosition) return;
    const sens = this.x > 0 ? -1 : 1;
    halo(ctx, x + sens * r * 1.38, y - r * 0.83, r * 0.9, [255, 150, 50], Math.max(0, Math.sin(this.age * 0.07)) * 0.7);
  }
}

// L'essaim : à sa mort, 3 petits glitch s'échappent (ils rapportent peu).
export class Essaim extends Ennemi {
  #entites = null;
  #cible;
  #facteur;

  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.9, 65 * facteur, 14);
    this.#cible = [cibleX, cibleY];
    this.#facteur = facteur;
    this.recompense = Math.round(18 * facteur ** 0.15);
    this.degats = 2;
  }

  mettreAJour(entites) {
    this.#entites = entites;
    this.deplacer();
  }

  detruire() {
    if (this.estMort) return;
    super.detruire();
    if (this.#entites === null) return;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.random();
      const g = new Glitch(this.x + Math.cos(a) * 12, this.y + Math.sin(a) * 12, this.#cible[0], this.#cible[1], this.#facteur * 0.6);
      g.recompense = 1;
      this.#entites.push(g);
    }
  }

  get teinte() {
    return [85, 205, 125];
  }

  get rythme() {
    return 0.08;
  }

  // L'essaim : une poche gluante pleine de petits glitchs
  peindre(c, r, image) {
    const g = [0, 0.07, 0, -0.07][image];
    volume(c, ovale(0, r * 0.02, r * (1.02 + g), r * (1.02 - g)), this.teinte, 0, 0, r, 2.2);
    plat(c, ovale(-r * 0.38, -r * 0.5, r * 0.3, r * 0.17, -0.6), 'rgba(255,255,255,0.65)', 0);
    oeil(c, r * 0.18, -r * 0.28, r * 0.23);
    oeil(c, r * 0.66, -r * 0.22, r * 0.18);
    oeil(c, r * 0.46, -r * 0.62, r * 0.14);
    trait(c, [[r * 0.14, r * 0.14], [r * 0.4, r * 0.28], [r * 0.68, r * 0.12]], ENCRE, 1.6);
  }

  animer(ctx, x, y, r) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + this.age * 0.035;
      const cx = x + Math.cos(a) * r * 0.55;
      const cy = y + r * 0.45 + Math.sin(a) * r * 0.22;
      ctx.fillStyle = ENCRE;
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = '#7ff6f6';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }
}

// Classe commune des boss du Monde 3 : ils invoquent régulièrement des renforts.
class BossInvocateur extends Ennemi {
  #entites = null;
  #cible;
  #facteur;
  #delai;
  #attente;

  constructor(x, y, cibleX, cibleY, vitesse, pv, rayon, facteur, delai) {
    super(x, y, cibleX, cibleY, vitesse, pv, rayon);
    this.#cible = [cibleX, cibleY];
    this.#facteur = facteur;
    this.#delai = delai;
    this.#attente = delai;
  }

  mettreAJour(entites) {
    this.#entites = entites;
    this.deplacer();
    if (--this.#attente > 0) return;
    this.#attente = this.#delai;
    this.invoquer(entites, this.#cible[0], this.#cible[1], this.#facteur);
  }

  // Redéfinie par les filles : crée les renforts
  invoquer() {}
}

// Le gardien : boss toutes les 5 vagues, invoque 2 glitch régulièrement.
export class Gardien extends BossInvocateur {
  constructor(x, y, cibleX, cibleY, facteur, numero = 5) {
    super(x, y, cibleX, cibleY, 0.45, 420 * facteur, 30, facteur, 260);
    this.recompense = Math.round(140 * facteur ** 0.15);
    this.degats = 9;
    this.armure = 1 + 0.3 * numero;
  }

  invoquer(entites, cx, cy, facteur) {
    for (let i = 0; i < 2; i++) {
      const g = new Glitch(this.x + (i ? 20 : -20), this.y, cx, cy, facteur * 0.6);
      g.recompense = 1;
      entites.push(g);
    }
    Son.jouer('drone');
  }

  get teinte() {
    return [128, 100, 225];
  }

  get flotte() {
    return true;
  }

  // Le gardien : un œil immense escorté d'éclats
  peindre(c, r) {
    volume(c, reguliers(0, 0, r, 8, Math.PI / 8), [72, 56, 130], 0, 0, r, 3);
    volume(c, reguliers(0, 0, r * 0.74, 8, Math.PI / 8), this.teinte, 0, 0, r * 0.74, 2.2);
    plat(c, ovale(0, 0, r * 0.52, r * 0.38), '#fff5ff', 2.4);
    plat(c, cercle(r * 0.12, 0, r * 0.24), '#ff4fc4', 0);
    plat(c, cercle(r * 0.14, 0, r * 0.11), ENCRE, 0);
    plat(c, cercle(r * 0.05, -r * 0.1, r * 0.06), '#ffffff', 0);
    trait(c, [[-r * 0.6, -r * 0.46], [0, -r * 0.3], [r * 0.6, -r * 0.46]], [48, 34, 92], r * 0.14, 1);
  }

  animer(ctx, x, y, r) {
    halo(ctx, x, y, r * 1.5, [180, 90, 255], 0.2 + 0.08 * Math.sin(this.age * 0.1));
    for (let k = 0; k < 4; k++) {
      const a = this.age * 0.02 + (k * Math.PI) / 2;
      const cx = x + Math.cos(a) * r * 1.38;
      const cy = y + Math.sin(a) * r * 1.1;
      plat(ctx, poly([[cx, cy - 8], [cx + 5, cy], [cx, cy + 8], [cx - 5, cy]]), '#ff8ade', 1.6);
    }
  }
}

// Boss FINAL du Monde 3 : l'Architecte du Vide. Invoque des Artilleurs : il faut tenir à distance ET au contact.
export class Architecte extends BossInvocateur {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 0.32, 600 * facteur, 50, facteur, 420);
    this.recompense = 300;
    this.degats = 14;
    this.armure = 12;
  }

  invoquer(entites, cx, cy, facteur) {
    const a = new Artilleur(this.x, this.y, cx, cy, facteur * 0.4);
    a.recompense = 4;
    entites.push(a);
    Son.jouer('drone');
  }

  get teinte() {
    return [255, 95, 200];
  }

  get flotte() {
    return true;
  }

  // L'Architecte du Vide : un noyau masqué au centre de cadres qui tournent
  peindre(c, r) {
    volume(c, reguliers(0, 0, r * 0.62, 4, Math.PI / 2), [54, 30, 90], 0, 0, r * 0.62, 3);
    volume(c, poly([[-r * 0.34, -r * 0.28], [r * 0.34, -r * 0.28], [r * 0.2, r * 0.22], [0, r * 0.38], [-r * 0.2, r * 0.22]]), [240, 225, 255], 0, 0, r * 0.34, 2.4);
    for (const s of [-1, 1]) plat(c, poly([[s * r * 0.25, -r * 0.14], [s * r * 0.06, -r * 0.05], [s * r * 0.18, r * 0.04]]), '#d4147f', 1.2);
    plat(c, reguliers(0, -r * 0.42, r * 0.1, 4), '#ffd84a', 1.6);
  }

  animer(ctx, x, y, r) {
    const pulse = 1 + 0.05 * Math.sin(this.age * 0.1);
    halo(ctx, x, y, r * 1.7, [255, 60, 180], 0.22);
    for (let k = 0; k < 3; k++) {
      const a = this.age * 0.009 * (k % 2 ? -1 : 1) + k * 0.7;
      const d = r * (1.3 - k * 0.24) * pulse;
      const pts = [0, 1, 2, 3, 0].map((i) => [x + Math.cos(a + (i * Math.PI) / 2) * d, y + Math.sin(a + (i * Math.PI) / 2) * d]);
      trait(ctx, pts, ['#ff5fc8', '#b36bff', '#63e8ff'][k], 3.5 - k * 0.6, 1.2);
      for (let i = 0; i < 4; i++) plat(ctx, cercle(pts[i][0], pts[i][1], 4 - k * 0.6), '#fff0fa', 1.2);
    }
  }
}
