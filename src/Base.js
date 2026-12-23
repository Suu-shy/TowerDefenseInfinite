import Tireur from './Tourelle_base.js';
import Ennemi from './Ennemi.js';
import Obus from './Obus.js';
import ZoneDegats from './ZoneDegats.js';
import Soldat from './Soldat.js';

const PRIX_AMELIORATION = [500, 1000, 1800, 3000, 5000]; // 1 zone ; 2 obus ; 3 soldats ; 4 deuxième canon ; 5 bouclier
const DESCRIPTIONS = ['Dégâts de zone', 'Artillerie : obus + zone', 'Soldat toutes les 8 s', 'Deuxième canon', 'Bouclier d\'énergie'];
const RAYON_ZONE_TIR = 45; // niveau 1 : les tirs de la base blessent aussi les ennemis proches de la cible
const PART_ZONE_TIR = 0.5; //   ... à 50 % des dégâts
const DELAI_OBUS = 360; // niveau 2 : un obus toutes les 6 s (x1)
const PORTEE_OBUS = 520; // artillerie : touche presque partout...
const PORTEE_MIN_OBUS = 110; // ...sauf trop près de la base (zone morte)
const DELAI_SOLDAT = 480; // niveau 3 : un soldat toutes les 8 s (x1)...
const MAX_SOLDATS = 4; // ...4 en même temps au maximum
const BOUCLIER_MAX = 30; // niveau 5 : absorbe 30 dégâts, puis se recharge (ce n'est pas un soin de la base)
const DELAI_BOUCLIER = 180; // frames sans dégâts avant que le bouclier se recharge
const DECALAGE_JUMEAUX = 17; // niveau 4 : les deux canons sont posés de part et d'autre du centre
const LONGUEUR_CANON = 42; // canon unique
const LONGUEUR_JUMEAU = 31; // canons jumeaux (plus courts)
const OR = [255, 214, 90];
const ACIER = [188, 196, 200];

export default class Base extends Tireur {
  #pv; // [POO] Points de vie privés (aucune méthode de soin : la base ne se régénère jamais)
  #niveau = 0; // [POO] 0 = base de départ ; seule ameliorer() le fait monter
  #charge = 0; // frames de charge de l'obus
  #attenteSoldat = 0;
  #bouclier = 0;
  #sansDegats = 0;
  angle2 = 0; // angle du deuxième canon (niveau 4)
  #recharges = [0, 0]; // niveau 4 : délai propre à chaque canon (ils tirent chacun leur tour)
  #recul = [0, 0]; // recul visuel de chaque canon (1 = tout juste tiré)

  constructor(x, y) {
    super(x, y, 30, 150, 30, 12);
    this.#pv = 100;
    this.pvMax = 100;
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

  // [POO] Seul moyen d'endommager la base : méthode sécurisée
  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
    if (this.#bouclier > 0) {
      const absorbe = Math.min(this.#bouclier, degats);
      this.#bouclier -= absorbe;
      this.#sansDegats = 0;
      degats -= absorbe;
      if (degats <= 0) return;
    }
    this.#pv = Math.max(0, this.#pv - degats);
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

  // Point de sortie du canon i (bout du tube) : les projectiles partent de là
  #bouche(i) {
    const double = this.#niveau >= 4;
    const a = i === 0 ? this.angle : this.angle2;
    const mx = 0;
    const my = double ? (i === 0 ? -DECALAGE_JUMEAUX : DECALAGE_JUMEAUX) : 0;
    const l = double ? LONGUEUR_JUMEAU : LONGUEUR_CANON;
    return { x: this.x + mx + Math.cos(a) * l, y: this.y + my + Math.sin(a) * l };
  }

  #lancer(i, cible, entites) {
    const projectile = this.creerProjectile(cible);
    const bouche = this.#bouche(i);
    projectile.x = bouche.x;
    projectile.y = bouche.y;
    entites.push(projectile);
    this.#recul[i] = 1;
  }

  // Niveaux 0 à 3 : un seul canon
  tirer(cible, entites) {
    this.#lancer(0, cible, entites);
  }

  // Niveau 4 : DEUX canons, qui tirent chacun leur tour (le 2e démarre un demi-cycle après le 1er)
  // et visent deux cibles différentes (ou la même s'il n'y en a qu'une). Même cadence totale qu'avant.
  #tirerCanonsJumeaux(entites) {
    const premiere = this.trouverCible(entites);
    const seconde = premiere && (this.trouverCible(entites, premiere) ?? premiere);
    if (premiere) this.angle = Math.atan2(premiere.y - this.y, premiere.x - this.x);
    this.angle2 = seconde ? Math.atan2(seconde.y - this.y, seconde.x - this.x) : this.angle;
    const cibles = [premiere, seconde];
    for (let i = 0; i < 2; i++) {
      this.#recharges[i] = Math.max(0, this.#recharges[i] - 1);
      if (!cibles[i] || this.#recharges[i] > 0) continue;
      this.#lancer(i, cibles[i], entites);
      this.#recharges[i] = this.cadenceEffective;
      this.#recharges[1 - i] = Math.max(this.#recharges[1 - i], Math.round(this.cadenceEffective / 2));
    }
  }

  mettreAJour(entites) {
    if (this.#niveau >= 4) this.#tirerCanonsJumeaux(entites);
    else super.mettreAJour(entites);
    this.#recul[0] *= 0.86;
    this.#recul[1] *= 0.86;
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


  // ---------- Dessin : la base change d'apparence à chaque amélioration ----------

  // Polygone régulier centré sur (0, 0) (repère déjà translaté sur la base)
  #polygone(n, rayon, rotation = 0) {
    beginShape();
    for (let i = 0; i < n; i++) {
      const a = rotation + (i / n) * Math.PI * 2;
      vertex(Math.cos(a) * rayon, Math.sin(a) * rayon);
    }
    endShape(CLOSE);
  }

  // Niv. 1 : pointes orangées autour de la coque (les tirs explosent en zone)
  #dessinerPointes() {
    noStroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      push();
      rotate(a);
      fill(150, 80, 30);
      triangle(this.rayon * 0.82, -5.5, this.rayon * 0.82, 5.5, this.rayon + 7, 0);
      fill(255, 175, 70);
      triangle(this.rayon * 0.9, -3, this.rayon * 0.9, 3, this.rayon + 6, 0);
      pop();
    }
  }

  // Niv. 3 : trois casernes accrochées à la coque, porte éclairée
  #dessinerCasernes() {
    for (let k = 0; k < 3; k++) {
      push();
      rotate(Math.PI / 2 + (k * Math.PI * 2) / 3 + Math.PI / 3);
      translate(this.rayon * 0.98, 0);
      noStroke();
      fill(30, 38, 44);
      rect(-5, -9, 17, 18, 2);
      fill(86, 112, 134);
      rect(-4, -8, 15, 16, 2);
      fill(60, 80, 98);
      rect(-4, 2, 15, 6);
      fill(255, 215, 120, 150 + 80 * Math.sin(frameCount * 0.08 + k * 2));
      rect(5, -3, 5, 6, 1); // porte
      stroke(30, 38, 44);
      strokeWeight(1);
      line(-4, -8, 11, -8);
      pop();
    }
  }

  // Coque principale : un peu plus riche à chaque niveau
  #dessinerCoque() {
    const n = this.#niveau;
    const R = this.rayon;
    // Anneau extérieur
    stroke(20, 80, 60);
    strokeWeight(2);
    fill(60, 200, 140);
    circle(0, 0, R * 2);
    // Plaque de blindage (octogone à partir du niv. 2)
    noStroke();
    fill(48, 165, 118);
    if (n >= 2) {
      this.#polygone(8, R * 0.95, Math.PI / 8);
      stroke(255, 130, 60, 200);
      strokeWeight(2);
      noFill();
      this.#polygone(8, R * 0.95, Math.PI / 8);
    } else {
      circle(0, 0, R * 1.7);
    }
    // Lignes de panneaux
    stroke(20, 80, 60, 150);
    strokeWeight(1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
    }
    // Reflet haut-gauche
    noStroke();
    fill(255, 255, 255, 26);
    arc(0, 0, R * 1.85, R * 1.85, Math.PI * 1.05, Math.PI * 1.55);
    // Coeur
    fill(25, 90, 70);
    circle(0, 0, R * (n >= 4 ? 0.75 : 1.05));
    if (n >= 5) {
      // Coeur d'énergie doré/cyan qui pulse, bague dorée
      const p = 0.5 + 0.5 * Math.sin(frameCount * 0.08);
      noFill();
      stroke(...OR);
      strokeWeight(2.5);
      circle(0, 0, R * 2 - 2);
      noStroke();
      fill(110, 200, 255, 60 + 60 * p);
      circle(0, 0, R * 0.9 + 4 * p);
    }
  }

  // Niv. 2 : silo d'artillerie, ses volets s'ouvrent pendant la charge de l'obus
  #dessinerSilo() {
    const r = this.#niveau >= 4 ? 8 : 14;
    const c = this.chargeObus;
    push();
    noFill();
    stroke(25, 35, 32);
    strokeWeight(4);
    circle(0, 0, r * 2);
    stroke(255, 150 + 90 * c, 60, 120 + 130 * c);
    strokeWeight(2);
    circle(0, 0, r * 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      stroke(25, 35, 32);
      strokeWeight(2);
      line(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r + 3 + 3 * c), Math.sin(a) * (r + 3 + 3 * c));
    }
    pop();
  }

  // Un canon : socle, tube d'acier, frein de bouche, bande de couleur ; `a` = angle, `recul` 0 -> 1
  #dessinerCanon(mx, my, a, recul, longueur, largeur) {
    const n = this.#niveau;
    const rec = recul * 6;
    const lon = longueur - rec;
    const bande = n >= 5 ? OR : n >= 2 ? [255, 130, 60] : [90, 230, 170];
    push();
    translate(mx, my);
    rotate(a);
    noStroke();
    fill(25, 30, 30);
    rect(-4, -largeur / 2 - 1.5, lon + 4, largeur + 3, 1);
    fill(...ACIER);
    rect(-4, -largeur / 2, lon + 4, largeur);
    fill(246, 249, 250);
    rect(-4, -largeur / 2 + 0.8, lon + 4, 1.6);
    fill(110, 120, 124);
    rect(-4, largeur / 2 - 2.2, lon + 4, 2.2);
    fill(...bande);
    rect(lon * 0.42, -largeur / 2 - 1, 3, largeur + 2);
    if (n >= 3) rect(lon * 0.2, -largeur / 2 - 1, 2, largeur + 2);
    fill(60, 68, 70);
    rect(lon - 7, -largeur / 2 - 2, 8, largeur + 4, 1);
    fill(20, 24, 24);
    rect(lon - 4, -largeur / 2 - 2, 1.5, largeur + 4);
    // Socle tournant
    fill(32, 42, 40);
    circle(0, 0, largeur + 9);
    fill(...bande);
    circle(0, 0, largeur + 2);
    fill(32, 42, 40);
    circle(0, 0, largeur - 3);
    // Flamme de bouche
    if (recul > 0.55) {
      fill(255, 245, 190, 255 * recul);
      triangle(lon + 1, -largeur * 0.6, lon + 1, largeur * 0.6, lon + 10 + 8 * recul, 0);
      fill(255, 180, 60, 200 * recul);
      circle(lon + 3, 0, largeur * 1.5 * recul);
    }
    pop();
  }

  // Bouclier hexagonal d'énergie (niv. 5)
  #dessinerBouclier() {
    const f = this.#bouclier / BOUCLIER_MAX;
    const r = this.rayon + 15;
    const rot = frameCount * 0.004;
    push();
    fill(110, 200, 255, 10 + 26 * f);
    stroke(110, 200, 255, 70 + 160 * f);
    strokeWeight(3);
    this.#polygone(6, r, rot);
    stroke(220, 245, 255, 40 + 90 * f);
    strokeWeight(1);
    noFill();
    this.#polygone(6, r - 5, -rot * 1.6);
    noStroke();
    fill(210, 240, 255, 120 + 120 * f);
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * Math.PI * 2;
      circle(Math.cos(a) * r, Math.sin(a) * r, 5);
    }
    pop();
  }

  afficher() {
    const n = this.#niveau;
    const R = this.rayon;
    push();
    translate(this.x, this.y);
    noStroke();
    fill(0, 0, 0, 55); // ombre portée
    circle(3, 5, R * 2.5);

    if (n >= 1) this.#dessinerPointes();
    this.#dessinerCoque();
    if (n >= 3) this.#dessinerCasernes();
    if (n >= 2) this.#dessinerSilo();

    if (n >= 4) {
      this.#dessinerCanon(0, -DECALAGE_JUMEAUX, this.angle, this.#recul[0], LONGUEUR_JUMEAU, 6);
      this.#dessinerCanon(0, DECALAGE_JUMEAUX, this.angle2, this.#recul[1], LONGUEUR_JUMEAU, 6);
    } else {
      this.#dessinerCanon(0, 0, this.angle, this.#recul[0], LONGUEUR_CANON, 8);
    }

    if (n >= 2) this.#afficherCharge();
    if (n >= 2 && this.#charge >= DELAI_OBUS) {
      noStroke(); // obus prêt : la base brille
      fill(255, 255, 255, 30 + 24 * Math.sin(frameCount * 0.2));
      circle(0, 0, R * 2.7);
    }
    if (this.#bouclier > 0) this.#dessinerBouclier();

    // Barre de vie
    const haut = -R - (n >= 5 ? 24 : 15);
    noStroke();
    fill(25, 28, 28);
    rect(-R - 1, haut - 1, R * 2 + 2, 8, 2);
    fill(60);
    rect(-R, haut, R * 2, 6, 1);
    const part = this.#pv / this.pvMax;
    fill(part > 0.5 ? color(80, 220, 100) : part > 0.25 ? color(240, 190, 60) : color(235, 80, 70));
    rect(-R, haut, R * 2 * part, 6, 1);

    // Pastilles dorées sous la base = son niveau d'amélioration
    for (let i = 0; i < n; i++) {
      const px = (i - (n - 1) / 2) * 9;
      const py = R + (n >= 5 ? 22 : 11);
      push();
      translate(px, py);
      rotate(Math.PI / 4);
      fill(25, 28, 28);
      rect(-3.5, -3.5, 7, 7);
      fill(...OR);
      rect(-2.5, -2.5, 5, 5);
      pop();
    }
    pop();
  }

  // Anneau orange qui se remplit pendant la charge de l'obus (plein = prêt)
  #afficherCharge() {
    push();
    noFill();
    stroke(255, 170, 60, this.#charge >= DELAI_OBUS ? 255 : 160);
    strokeWeight(3);
    const d = this.rayon * 2 + 12;
    arc(0, 0, d, d, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.chargeObus);
    pop();
  }
}
