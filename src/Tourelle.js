import Tireur from './Tourelle_base.js';

const NIVEAU_MAX = 5;
const SURCHARGE_CADENCE = 0.4; // Overcharge : délai entre deux tirs x0,4 (soit 2,5x plus de tirs)
const SURCHARGE_DEGATS = 1.5; // Overcharge : +50 % de dégâts
const GAIN_PORTEE = 1.1; // chaque amélioration agrandit le rayon d'attaque de 10 %
const OR = [255, 225, 60];
const ACIER = [185, 192, 198];

// Mélange deux couleurs [r, g, b] (t = 0 -> a, t = 1 -> b)
export function melanger(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}

// Classe MÈRE des tourelles : nom, prix, niveau, amélioration et dessin en triangle.
// Les filles ne changent que les chiffres (stats, couleur, longueur/largeur du triangle, anneau d'emplacements).
export default class Tourelle extends Tireur {
  #niveau = 1; // [POO] Niveau privé : seules ameliorer() et promouvoir() peuvent le faire monter
  #elite = false; // niveau 6 : seconde capacité, une seule tourelle élite par type

  constructor(x, y, nom, prixBase, rayon, portee, cadence, degats) {
    super(x, y, rayon, portee, cadence, degats);
    this.nom = nom;
    this.prixBase = prixBase;
    this.couleur = [255, 255, 255]; // redéfinis par les filles :
    this.longueur = 30; //   longueur du triangle (pointe -> base)
    this.largeur = 20; //   largeur du triangle (côté de la base)
    this.maximum = 1; //   nombre max d'exemplaires = nombre d'emplacements de son anneau
    this.rayonAnneau = 100; //   distance entre la base et ses emplacements
    this.surcharge = false; // mis à jour par Jeu à chaque frame (Overcharge du type en cours ?)
    this.indexType = 0; //   index du type dans le catalogue de Jeu
    this.prixZone = 0; //   > 0 : la zone (anneau) de ce type est à acheter avant de pouvoir poser ses tourelles
    this.capacite = ''; //   seconde capacité débloquée par le statut élite (décrite ici, codée dans creerProjectile/tirer)
    this.recul = 0; //   recul visuel de l'arme (1 = tout juste tiré, redescend vers 0)
  }

  get couleurSombre() {
    return melanger(this.couleur, [18, 20, 24], 0.55);
  }

  get couleurClaire() {
    return melanger(this.couleur, [255, 255, 255], 0.5);
  }

  // Un tir est parti ce tour-ci : la recharge vient de repasser au-dessus de sa valeur précédente
  mettreAJour(entites) {
    const avant = this.recharge;
    super.mettreAJour(entites);
    if (this.recharge > avant) this.recul = 1;
    this.recul *= 0.86;
  }

  get cadenceEffective() {
    return this.surcharge ? Math.max(2, Math.round(this.cadence * SURCHARGE_CADENCE)) : this.cadence;
  }

  get degatsEffectifs() {
    return this.surcharge ? this.degats * SURCHARGE_DEGATS : this.degats;
  }

  get couleurProjectile() {
    return this.surcharge ? this.couleur : undefined; // projectiles à la couleur de la tourelle
  }

  get niveau() {
    return this.#niveau;
  }

  get niveauMax() {
    return NIVEAU_MAX;
  }

  get estAuMax() {
    return this.#niveau >= NIVEAU_MAX;
  }

  get prixAmelioration() {
    return Math.round(this.prixBase * 0.7 * 1.6 ** (this.#niveau - 1));
  }

  get estElite() {
    return this.#elite;
  }

  get peutEtrePromue() {
    return this.#niveau === NIVEAU_MAX && !this.#elite;
  }

  // Niveau 6 : même progression que les autres niveaux, une étape de plus
  get prixElite() {
    return Math.round(this.prixBase * 0.7 * 1.6 ** NIVEAU_MAX);
  }

  // Améliore dégâts, vitesse d'attaque ET rayon d'attaque (le paiement est géré par Jeu)
  ameliorer() {
    if (this.estAuMax) return;
    this.#monter();
  }

  // Passage élite : niveau au-dessus du max + seconde capacité (le paiement et la règle « un par type » sont gérés par Jeu)
  promouvoir() {
    if (!this.peutEtrePromue) return;
    this.#monter();
    this.#elite = true;
  }

  #monter() {
    this.#niveau++;
    this.degats *= 1.35;
    this.cadence = Math.max(4, Math.round(this.cadence * 0.85));
    this.portee *= GAIN_PORTEE;
  }

  // ---------- Dessin ----------
  // Apparence : 1 = de base ; 2-3 = ailerons + plaque boulonnée ; 4 = blindage + nacelles ; 5 = couronne
  // de satellites en orbite ; élite = contour et anneau dorés. Chaque fille dessine son arme (dessinerArme).

  // Plateforme ronde sous la tourelle (non tournante)
  #dessinerPlateforme() {
    const n = this.#niveau;
    const pr = this.rayon + 5;
    const clair = this.couleurClaire;
    noStroke();
    fill(0, 0, 0, 50);
    circle(2, 3, pr * 2.1); // ombre
    stroke(...this.couleur, 90);
    strokeWeight(1.5);
    fill(30, 33, 38);
    circle(0, 0, pr * 2);
    noFill();
    stroke(...this.couleur, 60);
    circle(0, 0, pr * 1.45);
    if (n >= 2) {
      noStroke();
      fill(...clair, 200); // quatre boulons
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        circle(Math.cos(a) * pr * 0.82, Math.sin(a) * pr * 0.82, 2.4);
      }
    }
    if (n >= 4) {
      noFill();
      stroke(...clair, 190); // blindage octogonal
      strokeWeight(2);
      beginShape();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
        vertex(Math.cos(a) * (pr + 2), Math.sin(a) * (pr + 2));
      }
      endShape(CLOSE);
    }
    if (n >= 5) {
      const t = frameCount * 0.035;
      noFill();
      stroke(...this.couleur, 90);
      strokeWeight(1);
      circle(0, 0, (pr + 9) * 2);
      noStroke();
      for (let k = 0; k < 3; k++) {
        const a = t + (k * Math.PI * 2) / 3;
        fill(...this.couleur, 90);
        circle(Math.cos(a) * (pr + 9), Math.sin(a) * (pr + 9), 8);
        fill(255, 255, 255, 235);
        circle(Math.cos(a) * (pr + 9), Math.sin(a) * (pr + 9), 3.4);
      }
    }
    if (this.#elite) {
      noFill();
      stroke(...OR, 220);
      strokeWeight(2);
      circle(0, 0, (pr + 3) * 2);
    }
  }

  // Corps : aileron, coque à facettes, panneau central, pods, cœur lumineux
  #dessinerCorps() {
    const n = this.#niveau;
    const L = this.longueur;
    const W = this.largeur;
    const c = this.couleur;
    const sombre = this.couleurSombre;
    const clair = this.couleurClaire;
    const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.12);

    // Ailerons arrière (niv. 2+)
    if (n >= 2) {
      noStroke();
      for (const s of [-1, 1]) {
        fill(...sombre);
        triangle(-L * 0.02, s * W * 0.42, -L * 0.62, s * W * (n >= 4 ? 1.05 : 0.9), -L * 0.5, s * W * 0.3);
        fill(...c, 190);
        triangle(-L * 0.18, s * W * 0.44, -L * 0.5, s * W * (n >= 4 ? 0.9 : 0.78), -L * 0.48, s * W * 0.4);
      }
    }

    // Coque
    if (this.#elite) {
      stroke(...OR);
      strokeWeight(3);
      strokeJoin(ROUND);
    } else {
      stroke(...sombre);
      strokeWeight(1.2);
    }
    fill(...c);
    triangle(L / 2, 0, -L / 2, -W / 2, -L / 2, W / 2);
    noStroke();
    fill(...clair, 120); // facette éclairée
    triangle(L / 2, 0, -L / 2, -W / 2, -L / 2, 0);
    fill(0, 0, 0, 55); // facette dans l'ombre
    triangle(L / 2, 0, -L / 2, 0, -L / 2, W / 2);
    // Panneau central sombre
    fill(...sombre, 230);
    triangle(L * 0.26, 0, -L * 0.22, -W * 0.24, -L * 0.22, W * 0.24);
    if (n >= 2) {
      stroke(...clair, 200); // liseré lumineux du panneau
      strokeWeight(1);
      line(L * 0.26, 0, -L * 0.22, -W * 0.24);
      line(L * 0.26, 0, -L * 0.22, W * 0.24);
      noStroke();
    }

    // Blindage (niv. 4+) : chevrons et nacelles latérales
    if (n >= 4) {
      noFill();
      stroke(...clair, 210);
      strokeWeight(1.6);
      for (const s of [-1, 1]) {
        line(L * 0.12, s * W * 0.14, -L * 0.34, s * W * 0.42);
        line(L * 0.02, s * W * 0.08, -L * 0.4, s * W * 0.36);
      }
      noStroke();
      for (const s of [-1, 1]) {
        fill(...sombre);
        circle(-L * 0.18, s * W * 0.6, 7);
        fill(...c);
        circle(-L * 0.18, s * W * 0.6, 4.5);
        fill(255, 255, 255, 150 + 90 * pulse);
        circle(-L * 0.18, s * W * 0.6, 2);
      }
    }

    // Réacteur arrière (niv. 5)
    if (n >= 5) {
      noStroke();
      fill(...c, 70 + 60 * pulse);
      circle(-L * 0.52, 0, 10 + 4 * pulse);
      fill(255, 255, 255, 190);
      circle(-L * 0.52, 0, 3.5);
    }
  }

  // Cœur lumineux, par-dessus l'arme
  #dessinerCoeur() {
    const n = this.#niveau;
    const L = this.longueur;
    const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.12);
    noStroke();
    fill(...this.couleur, 60 + 50 * pulse);
    circle(-L * 0.12, 0, 5 + n * 1.2 + 2 * pulse);
    fill(255, 255, 255, 235);
    circle(-L * 0.12, 0, 2 + n * 0.5);
  }

  // Arme propre à chaque fille (repère : pointe vers +x, déjà tourné et à l'échelle). Redéfinie par les filles.
  dessinerArme() {
    noStroke();
    fill(...ACIER);
    rect(0, -2, this.longueur * 0.5 + 4, 4);
  }

  // Dessin complet centré sur (x, y), pointe vers `angle` ; `taille` = échelle (1 = taille réelle)
  dessinerTriangle(x, y, angle, taille) {
    push();
    translate(x, y);
    scale(taille);
    this.#dessinerPlateforme();
    rotate(angle);
    this.#dessinerCorps();
    this.dessinerArme();
    this.#dessinerCoeur();
    pop();
  }

  // Halo pulsant pendant l'Overcharge
  afficherAura() {
    noStroke();
    fill(...this.couleur, 70);
    circle(this.x, this.y, this.rayon * 3.2 * (1 + 0.15 * Math.sin(frameCount * 0.3)));
    fill(...this.couleur, 40);
    circle(this.x, this.y, this.rayon * 4.2 * (1 + 0.1 * Math.sin(frameCount * 0.3 + 1)));
  }

  afficher() {
    if (this.surcharge) this.afficherAura();
    this.dessinerTriangle(this.x, this.y, this.angle, 1);
    this.afficherNiveau();
  }

  // Petits losanges sous la tourelle = son niveau (dorés une fois élite)
  afficherNiveau() {
    const n = this.#niveau;
    for (let i = 0; i < n; i++) {
      push();
      translate(this.x + (i - (n - 1) / 2) * 7, this.y + this.rayon + 11);
      rotate(Math.PI / 4);
      noStroke();
      fill(20, 22, 26);
      rect(-2.8, -2.8, 5.6, 5.6);
      fill(this.#elite ? color(...OR) : color(255, 236, 140));
      rect(-1.8, -1.8, 3.6, 3.6);
      pop();
    }
  }
}
