import Entite from './Entite.js';
import Ennemi from './Ennemi.js';
import Son from './Son.js';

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
    noStroke();
    fill(255, 140, 60, 80);
    circle(this.x, this.y, 14);
    fill(255, 190, 90);
    circle(this.x, this.y, 7);
  }
}

// Le glitch : petit carré qui vibre, très rapide.
export class Glitch extends Ennemi {
  constructor(x, y, cibleX, cibleY, facteur) {
    super(x, y, cibleX, cibleY, 1.5, 20 * facteur, 9);
    this.recompense = Math.round(9 * facteur ** 0.15);
    this.degats = 1;
  }

  afficher() {
    const t = this.rayon * 1.6;
    noStroke();
    fill(255, 60, 200, 110);
    rect(this.x - t / 2 + (Math.random() - 0.5) * 5, this.y - t / 2 + (Math.random() - 0.5) * 5, t, t); // image fantôme
    fill(80, 235, 235);
    rect(this.x - t / 2, this.y - t / 2, t, t);
    this.afficherBarreVie();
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

  afficher() {
    noStroke();
    fill(70, 55, 120);
    rect(this.x - this.rayon, this.y - this.rayon, this.rayon * 2, this.rayon * 2, 3);
    fill(125, 100, 200);
    rect(this.x - this.rayon * 0.62, this.y - this.rayon * 0.62, this.rayon * 1.24, this.rayon * 1.24, 2);
    fill(30, 22, 60);
    rect(this.x - this.rayon * 0.25, this.y - this.rayon * 0.25, this.rayon * 0.5, this.rayon * 0.5);
    this.afficherBarreVie();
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

  afficher() {
    push();
    translate(this.x, this.y);
    rotate(Math.atan2(-this.y, -this.x) + Math.PI / 2); // pointe vers la base (qui est en 0, 0)
    noStroke();
    fill(215, 105, 50);
    triangle(0, -this.rayon * 1.2, -this.rayon, this.rayon * 0.9, this.rayon, this.rayon * 0.9);
    fill(255, 200, 100);
    circle(0, this.rayon * 0.1, this.rayon * 0.7);
    pop();
    this.afficherBarreVie();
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

  afficher() {
    noStroke();
    fill(70, 190, 110);
    circle(this.x, this.y, this.rayon * 2);
    fill(150, 240, 160);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + frameCount * 0.04;
      circle(this.x + Math.cos(a) * this.rayon * 0.5, this.y + Math.sin(a) * this.rayon * 0.5, this.rayon * 0.6);
    }
    this.afficherBarreVie();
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

  afficher() {
    push();
    translate(this.x, this.y);
    rotate(frameCount * 0.01);
    noStroke();
    fill(55, 45, 95);
    beginShape();
    for (let i = 0; i < 8; i++) vertex(Math.cos((i * Math.PI) / 4) * this.rayon, Math.sin((i * Math.PI) / 4) * this.rayon);
    endShape(CLOSE);
    fill(125, 100, 220);
    beginShape();
    for (let i = 0; i < 8; i++) vertex(Math.cos((i * Math.PI) / 4) * this.rayon * 0.65, Math.sin((i * Math.PI) / 4) * this.rayon * 0.65);
    endShape(CLOSE);
    pop();
    noStroke();
    fill(255, 80, 200);
    circle(this.x, this.y, this.rayon * 0.5 * (1 + 0.15 * Math.sin(frameCount * 0.15)));
    this.afficherBarreVie();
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

  afficher() {
    const pulse = 1 + 0.05 * Math.sin(frameCount * 0.1);
    noFill();
    for (let k = 0; k < 3; k++) {
      push();
      translate(this.x, this.y);
      rotate(frameCount * 0.008 * (k % 2 ? -1 : 1) + k);
      stroke(255, 80, 200, 200 - k * 50);
      strokeWeight(3);
      rectMode(CENTER);
      rect(0, 0, this.rayon * (2 - k * 0.45) * pulse, this.rayon * (2 - k * 0.45) * pulse);
      rectMode(CORNER);
      pop();
    }
    noStroke();
    fill(255, 80, 200, 70);
    circle(this.x, this.y, this.rayon * 1.2);
    fill(255, 230, 250);
    circle(this.x, this.y, this.rayon * 0.4 * pulse);
    this.afficherBarreVie();
  }
}
