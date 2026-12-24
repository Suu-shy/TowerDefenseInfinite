import Tireur from './Tourelle_base.js';
import Ennemi from './Ennemi.js';
import Obus from './Obus.js';
import ZoneDegats from './ZoneDegats.js';
import Soldat from './Soldat.js';
import Son from './Son.js';
import Effets from './Effets.js';

const PRIX_AMELIORATION = [500, 1000, 1800, 3000, 5000]; // 1 zone ; 2 obus ; 3 soldats ; 4 deuxième canon ; 5 bouclier
const DESCRIPTIONS = ['Dégâts de zone', 'Artillerie : obus + zone', 'Soldat toutes les 8 s', 'Deuxième canon', 'Bouclier d\'énergie'];
const RAYON_ZONE_TIR = 45; // niveau 1 : les tirs de la base blessent aussi les ennemis proches de la cible
const PART_ZONE_TIR = 0.5; //   ... à 50 % des dégâts
const DELAI_OBUS = 360; // niveau 2 : un obus toutes les 6 s (x1)
const PORTEE_OBUS = 850; // artillerie : touche presque partout...
const PORTEE_MIN_OBUS = 110; // ...sauf trop près de la base (zone morte)
const DELAI_SOLDAT = 480; // niveau 3 : un soldat toutes les 8 s (x1)...
const MAX_SOLDATS = 4; // ...4 en même temps au maximum
const BOUCLIER_MAX = 30; // niveau 5 : absorbe 30 dégâts, puis se recharge (ce n'est pas un soin de la base)
const DELAI_BOUCLIER = 180;
const PALETTE_BASE = [[60, 200, 140], [90, 205, 120], [70, 190, 200], [110, 150, 235], [170, 130, 235], [235, 190, 80]]; // couleur du corps selon le niveau // frames sans dégâts avant que le bouclier se recharge

export default class Base extends Tireur {
  #pv; // [POO] Points de vie privés (aucune méthode de soin : la base ne se régénère jamais)
  #niveau = 0; // [POO] 0 = base de départ ; seule ameliorer() le fait monter
  #charge = 0; // frames de charge de l'obus
  #attenteSoldat = 0;
  #bouclier = 0;
  #sansDegats = 0;
  angle2 = 0; // angle du deuxième canon (niveau 4)

  constructor(x, y) {
    super(x, y, 30, 150, 30, 12);
    this.#pv = 100;
    this.pvMax = 100;
    this.sonTir = 'tirBase';
  }

  get pv() {
    return this.#pv;
  }

  get niveau() {
    return this.#niveau;
  }

  get estAuMax() {
    return this.#niveau >= PRIX_AMELIORATION.length;
  }

  get prixAmelioration() {
    return PRIX_AMELIORATION[this.#niveau];
  }

  get descriptionAmelioration() {
    return DESCRIPTIONS[this.#niveau];
  }

  get bouclier() {
    return this.#bouclier;
  }

  get chargeObus() {
    return this.#charge / DELAI_OBUS; // 0 -> 1
  }

  // Le paiement est géré par Jeu
  ameliorer() {
    if (this.estAuMax) return;
    this.#niveau++;
    if (this.#niveau === 5) this.#bouclier = BOUCLIER_MAX;
  }

  // Roguelike uniquement : les serments changent les PV max ou soignent
  fortifier(delta) {
    this.pvMax += delta;
    this.#pv = Math.max(1, Math.min(this.pvMax, this.#pv + Math.max(0, delta)));
  }

  soigner(montant) {
    this.#pv = Math.min(this.pvMax, this.#pv + montant);
  }

  // [POO] Seul moyen d'endommager la base : méthode sécurisée
  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
    if (this.#bouclier > 0) {
      const absorbe = Math.min(this.#bouclier, degats);
      this.#bouclier -= absorbe;
      this.#sansDegats = 0;
      degats -= absorbe;
      if (degats <= 0) {
        Son.jouer('bouclier');
        return;
      }
    }
    this.#pv = Math.max(0, this.#pv - degats);
    Son.jouer('degatsBase');
    Effets.secouer(2.5);
    Effets.flasher(0.45);
    if (this.#pv === 0) this.detruire();
  }

  // Niveau 1+ : le tir normal fait des dégâts de zone
  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.#niveau >= 1) {
      projectile.rayonZone = RAYON_ZONE_TIR;
      projectile.partZone = PART_ZONE_TIR;
    }
    return projectile;
  }

  // Niveau 4 : le deuxième canon tire en même temps sur une autre cible (ou la même s'il n'y en a qu'une)
  tirer(cible, entites) {
    super.tirer(cible, entites);
    if (this.#niveau >= 4) this.planifierSecondTir(this.trouverCible(entites, cible) ?? cible);
  }

  mettreAJour(entites) {
    super.mettreAJour(entites);
    if (this.#niveau >= 4) {
      const premiere = this.trouverCible(entites);
      const seconde = premiere && this.trouverCible(entites, premiere);
      this.angle2 = seconde ? Math.atan2(seconde.y - this.y, seconde.x - this.x) : this.angle;
    }
    if (this.#niveau >= 5 && this.#bouclier < BOUCLIER_MAX && ++this.#sansDegats > DELAI_BOUCLIER) {
      this.#bouclier = Math.min(BOUCLIER_MAX, this.#bouclier + 0.1);
    }
    if (this.#niveau >= 3) this.#envoyerSoldat(entites);
    if (this.#niveau < 2) return;
    this.#charge = Math.min(DELAI_OBUS, this.#charge + 1);
    if (this.#charge < DELAI_OBUS) return;
    const cible = this.#choisirZone(entites);
    if (cible === null) return; // obus chargé : il part dès qu'un groupe entre dans la portée
    // On vise là où l'ennemi sera à l'atterrissage
    const x = cible.x + cible.vx * Obus.DUREE_VOL;
    const y = cible.y + cible.vy * Obus.DUREE_VOL;
    this.angle = Math.atan2(y - this.y, x - this.x);
    entites.push(new Obus(this.x, this.y, x, y));
    Son.jouer('obusCharge'); // le départ et la chute ont leurs propres sons (voir Obus)
    this.#charge = 0;
  }

  #envoyerSoldat(entites) {
    let vivants = 0;
    for (const e of entites) if (e instanceof Soldat && !e.estMort) vivants++;
    if (vivants >= MAX_SOLDATS) return;
    if (++this.#attenteSoldat < DELAI_SOLDAT) return;
    this.#attenteSoldat = 0;
    const a = Math.random() * Math.PI * 2;
    entites.push(new Soldat(this.x + Math.cos(a) * this.rayon, this.y + Math.sin(a) * this.rayon, this.x, this.y));
    Son.jouer('soldat');
  }

  // L'ennemi à portée autour duquel il y a le plus d'autres ennemis
  #choisirZone(entites) {
    const ennemis = entites.filter((e) => e instanceof Ennemi && !e.estMort);
    let meilleur = null;
    let score = 0;
    for (const ennemi of ennemis) {
      const d = dist(this.x, this.y, ennemi.x, ennemi.y);
      if (d > PORTEE_OBUS || d < PORTEE_MIN_OBUS) continue;
      let voisins = 0;
      for (const autre of ennemis) {
        if (dist(ennemi.x, ennemi.y, autre.x, autre.y) <= ZoneDegats.RAYON) voisins++;
      }
      if (voisins > score) {
        score = voisins;
        meilleur = ennemi;
      }
    }
    return meilleur;
  }

  // Portée de tir normal + (niveau 2) portée de l'artillerie et sa zone morte
  afficherPortee() {
    super.afficherPortee();
    if (this.#niveau < 2) return;
    push();
    fill(255, 60, 60, 22);
    stroke(255, 90, 90, 120);
    strokeWeight(1);
    circle(this.x, this.y, PORTEE_MIN_OBUS * 2);
    noFill();
    stroke(255, 170, 60, 130);
    strokeWeight(2);
    circle(this.x, this.y, PORTEE_OBUS * 2);
    pop();
  }

  // Un canon (niv. 0-3) ou deux canons jumelés (niv. 4+), avec recul et flash au tir
  afficherCanon() {
    push();
    strokeCap(SQUARE);
    const double = this.#niveau >= 4;
    const canons = double ? [this.angle, this.angle2] : [this.angle];
    canons.forEach((a, i) => {
      const cote = i === 0 ? 1 : -1;
      const decalage = double ? 5 * cote : 0;
      const recul = this.recul[i] * 5;
      const long = this.rayon * 1.3 - recul;
      const x0 = this.x - Math.sin(a) * decalage;
      const y0 = this.y + Math.cos(a) * decalage;
      stroke(double ? 200 : 240);
      strokeWeight(double ? 6 : 8);
      line(x0, y0, x0 + Math.cos(a) * long, y0 + Math.sin(a) * long);
      if (double) {
        stroke(255, 170, 60); // bouche orange
        strokeWeight(8);
        line(x0 + Math.cos(a) * (long - 5), y0 + Math.sin(a) * (long - 5), x0 + Math.cos(a) * long, y0 + Math.sin(a) * long);
      }
      if (this.recul[i] > 0.6) {
        noStroke();
        fill(255, 240, 150, 230);
        circle(x0 + Math.cos(a) * (long + 5), y0 + Math.sin(a) * (long + 5), 12 * this.recul[i]);
      }
    });
    pop();
  }

  // Corps de la base : change à chaque amélioration (couleur + équipements cumulés)
  #afficherCorps() {
    const n = this.#niveau;
    const r = this.rayon;
    push();
    noStroke();
    fill(...PALETTE_BASE[n]);
    circle(this.x, this.y, r * 2);
    if (n >= 1) { // zone : 4 plots blancs
      fill(255, 255, 255, 210);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        circle(this.x + Math.cos(a) * r * 0.82, this.y + Math.sin(a) * r * 0.82, 5);
      }
    }
    if (n >= 2) { // artillerie : plaque octogonale orange
      noFill();
      stroke(255, 170, 60);
      strokeWeight(3);
      beginShape();
      for (let i = 0; i < 8; i++) vertex(this.x + Math.cos((i * Math.PI) / 4 + Math.PI / 8) * r * 1.12, this.y + Math.sin((i * Math.PI) / 4 + Math.PI / 8) * r * 1.12);
      endShape(CLOSE);
    }
    if (n >= 3) { // soldats : 4 casernes aux points cardinaux
      noStroke();
      fill(110, 85, 60);
      rectMode(CENTER);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        rect(this.x + Math.cos(a) * r * 1.2, this.y + Math.sin(a) * r * 1.2, 11, 11, 2);
      }
      rectMode(CORNER);
    }
    if (n >= 5) { // bouclier : couronne dorée
      noFill();
      stroke(255, 215, 90);
      strokeWeight(2);
      circle(this.x, this.y, r * 2 + 6);
    }
    noStroke();
    fill(25, 90, 70);
    circle(this.x, this.y, r);
    pop();
  }

  afficher() {
    this.#afficherCorps();
    this.afficherCanon();
    if (this.#niveau >= 2) this.#afficherCharge();
    if (this.#bouclier > 0) {
      push();
      noFill();
      stroke(110, 200, 255, 60 + 160 * (this.#bouclier / BOUCLIER_MAX));
      strokeWeight(3);
      circle(this.x, this.y, this.rayon * 2 + 26);
      pop();
    }
    if (this.#niveau >= 2 && this.#charge >= DELAI_OBUS) {
      noStroke(); // obus prêt : la base brille
      fill(255, 255, 255, 40 + 30 * Math.sin(frameCount * 0.2));
      circle(this.x, this.y, this.rayon * 2.6);
    }

    const haut = this.y - this.rayon - 14;
    noStroke();
    fill(60);
    rect(this.x - this.rayon, haut, this.rayon * 2, 6);
    fill(80, 220, 100);
    rect(this.x - this.rayon, haut, this.rayon * 2 * (this.#pv / this.pvMax), 6);

    // Petits points sous la base = son niveau d'amélioration
    fill(255, 230, 120);
    for (let i = 0; i < this.#niveau; i++) {
      circle(this.x + (i - (this.#niveau - 1) / 2) * 7, this.y + this.rayon + 8, 4);
    }
  }

  // Anneau orange qui se remplit pendant la charge de l'obus (plein = prêt)
  #afficherCharge() {
    push();
    noFill();
    stroke(255, 170, 60, this.#charge >= DELAI_OBUS ? 255 : 160);
    strokeWeight(3);
    arc(this.x, this.y, this.rayon * 2 + 12, this.rayon * 2 + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.chargeObus);
    pop();
  }
}
