import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import ZoneDegats from './ZoneDegats.js';
import Particule from './Particule.js';
import Son from './Son.js';
import Qualite from './Qualite.js';
import Effets from './Effets.js';
import { halo, plat, cercle } from './Art.js';

const CHARGE = 24; // frames : la base se charge (lueur)
const MONTEE = 10; // frames : le laser blanc part vers le ciel
const EN_L_AIR = 24; // frames : l'obus est en l'air, hors de l'écran
const CHUTE = 22; // frames : le laser retombe sur la cible
const HAUTEUR = 2500; // longueur du laser (px du monde)

// Obus de la base améliorée : charge (lueur) -> laser blanc vers le ciel -> pause en l'air -> retombe sur la cible
// et crée une ZoneDegats.
export default class Obus extends Entite {
  static DUREE_VOL = CHARGE + MONTEE + EN_L_AIR + CHUTE; // sert à viser là où l'ennemi sera
  static PHASES = { CHARGE, MONTEE, EN_L_AIR, CHUTE }; // sert au rendu 3D
  #age = 0;

  get age() {
    return this.#age;
  }

  constructor(x, y, cibleX, cibleY) {
    super(x, y, 0, 0, 6);
    this.departX = x;
    this.departY = y;
    this.cibleX = cibleX;
    this.cibleY = cibleY;
  }

  // 0 -> 1 : avancement du vol (sert au rendu 3D)
  get progression() {
    return Math.min(1, this.#age / Obus.DUREE_VOL);
  }

  mettreAJour(entites) {
    const age = ++this.#age;
    if (age === CHARGE) Son.jouer('obusLancement'); // le faisceau part vers le ciel
    else if (age === CHARGE + MONTEE + EN_L_AIR) Son.jouer('obusSifflement'); // la boule retombe
    if (age < Obus.DUREE_VOL) return;
    this.#exploser(entites);
    this.detruire();
  }

  // Impact : gros dégâts instantanés dans la zone, onde de choc, puis la zone brûlante reste au sol
  #exploser(entites) {
    Son.jouer('obusImpact');
    Effets.secouer(7);
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      if (dist(this.cibleX, this.cibleY, e.x, e.y) <= ZoneDegats.RAYON + e.rayon) {
        e.recevoirDegats(30 + 0.05 * e.pvMax);
      }
    }
    const nb = Qualite.particules(24);
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2;
      entites.push(new Particule(this.cibleX, this.cibleY, Math.cos(a) * 3.5, Math.sin(a) * 3.5, 22, [255, 255, 255]));
    }
    entites.push(new ZoneDegats(this.cibleX, this.cibleY));
  }

  // Rayon lumineux vertical (halo translucide + cœur blanc)
  // Rayon lumineux vertical (halo doré + cœur blanc)
  #rayon(x, yHaut, yBas, alpha, epaisseur) {
    strokeCap(SQUARE);
    stroke(255, 170, 70, alpha * 0.25);
    strokeWeight(epaisseur * 4.5);
    line(x, yHaut, x, yBas);
    stroke(255, 225, 150, alpha * 0.55);
    strokeWeight(epaisseur * 2.2);
    line(x, yHaut, x, yBas);
    stroke(255, 255, 255, alpha);
    strokeWeight(epaisseur);
    line(x, yHaut, x, yBas);
  }

  afficher() {
    const t = this.#age;
    push();
    noFill();
    if (t < CHARGE) {
      // Lueur blanche qui grossit sur la base
      const p = t / CHARGE;
      noStroke();
      for (let k = 3; k >= 1; k--) {
        fill(255, 255, 255, 25 + 50 * p);
        circle(this.departX, this.departY, 30 * (0.8 + 0.5 * k) * (0.5 + p));
      }
    } else if (t < CHARGE + MONTEE) {
      // Laser blanc qui part vers le haut
      const p = (t - CHARGE) / MONTEE;
      this.#rayon(this.departX, this.departY - HAUTEUR * p, this.departY, 255, 5);
      noStroke();
      fill(255, 255, 255, 120);
      circle(this.departX, this.departY, 55);
    } else if (t < CHARGE + MONTEE + EN_L_AIR) {
      // Le laser s'estompe ; le repère d'impact pulse
      const p = (t - CHARGE - MONTEE) / EN_L_AIR;
      if (p < 0.4) this.#rayon(this.departX, this.departY - HAUTEUR, this.departY, 255 * (1 - p / 0.4), 4);
    }
    if (t >= CHARGE + MONTEE) {
      const q = Math.min(1, (t - CHARGE - MONTEE) / (EN_L_AIR + CHUTE));
      noFill();
      stroke(255, 255, 255, 70 + 80 * Math.sin(t * 0.5) ** 2);
      strokeWeight(1);
      circle(this.cibleX, this.cibleY, ZoneDegats.RAYON * 2 * (0.5 + 0.5 * q));
    }
    if (t >= CHARGE + MONTEE + EN_L_AIR) {
      // Le laser retombe du ciel sur la cible (il accélère)
      const p = (t - CHARGE - MONTEE - EN_L_AIR) / CHUTE;
      const tete = this.cibleY - HAUTEUR * (1 - p * p);
      this.#rayon(this.cibleX, tete - 500, tete, 255, 4);
      halo(drawingContext, this.cibleX, tete, 30, [255, 190, 90], 1);
      plat(drawingContext, cercle(this.cibleX, tete, 9), '#fff6d8', 2);
    }
    pop();
  }
}
