import Tireur from './Tourelle_base.js';
import Ennemi from './Ennemi.js';
import Obus from './Obus.js';
import ZoneDegats from './ZoneDegats.js';
import Soldat from './Soldat.js';
import Son from './Son.js';
import Effets from './Effets.js';
import { sprite, plat, volume, trait, boite, cercle, ovale, poly, reguliers, halo, ombre, jauge, teinter, rgb, dessinerBouclier, ENCRE } from './Art.js';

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
  // Un canon (niv. 0-3) ou deux canons jumelés (niv. 4+), avec recul et flash au tir
  afficherCanon() {
    const ctx = drawingContext;
    const double = this.#niveau >= 4;
    const canons = double ? [this.angle, this.angle2] : [this.angle];
    canons.forEach((a, i) => {
      const cote = i === 0 ? 1 : -1;
      const decalage = double ? 5.5 * cote : 0;
      const recul = this.recul[i] * 5;
      ctx.save();
      ctx.translate(this.x, this.y - 3);
      ctx.rotate(a);
      sprite(ctx, 'canonBase' + (double ? 2 : 1), 48, (c) => {
        const h = double ? 8.5 : 11;
        volume(c, boite(2, -h / 2, 34, h, h * 0.3), [84, 86, 120], 18, 0, h, 2);
        volume(c, boite(31, -h / 2 - 2, 8, h + 4, 2), double ? [255, 168, 56] : [240, 196, 80], 34, 0, h, 2);
        volume(c, boite(10, -h / 2 - 1, 5, h + 2, 1.5), [240, 196, 80], 12, 0, h, 1.6);
      }, -recul, decalage);
      if (this.recul[i] > 0.55) {
        halo(ctx, 45 - recul, decalage, 19 * this.recul[i], [255, 180, 70], 1);
        halo(ctx, 45 - recul, decalage, 9 * this.recul[i], [255, 250, 200], 1);
      }
      ctx.restore();
    });
    // La coupole qui porte les canons
    sprite(ctx, 'coupole' + this.#niveau, 20, (c) => {
      volume(c, cercle(0, 0, 13), PALETTE_BASE[this.#niveau], 0, 0, 13, 2.4);
      c.beginPath();
      c.arc(0, 0, 8, 0, Math.PI * 2);
      c.lineWidth = 1.6;
      c.strokeStyle = rgb(teinter(PALETTE_BASE[this.#niveau], 0.55));
      c.stroke();
      plat(c, reguliers(0, 0, 4.5, 5, -Math.PI / 2), '#ffe27a', 1.4);
    }, this.x, this.y - 3);
  }

  // Le donjon : muraille crénelée, toit à la couleur du niveau, et les équipements cumulés
  #peindreCorps(c, n, abime) {
    const r = this.rayon;
    const couleur = PALETTE_BASE[n];
    if (n >= 2) { // artillerie : plate-forme octogonale cerclée d'orange
      volume(c, reguliers(0, 3, r * 1.3, 8, Math.PI / 8), [112, 88, 92], 0, 0, r * 1.3, 2);
      plat(c, reguliers(0, 1, r * 1.17, 8, Math.PI / 8), '#f0a040', 1.6);
    }
    // muraille (épaisseur visible en bas) et créneaux
    volume(c, cercle(0, 5, r), [118, 108, 140], 0, 5, r, 2.6);
    for (const a of [1.05, 1.57, 2.09]) plat(c, boite(Math.cos(a) * r * 0.9 - 2.5, Math.sin(a) * r * 0.9 + 1, 5, 6.5, 2.5), '#ffd873', 1.4);
    volume(c, cercle(0, -2, r), [178, 170, 196], 0, -2, r, 2.4);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.31;
      volume(c, boite(Math.cos(a) * r * 0.9 - 4.5, Math.sin(a) * r * 0.9 - 6.5, 9, 9, 2), [204, 198, 220], Math.cos(a) * r, Math.sin(a) * r - 2, 6, 1.6);
    }
    volume(c, cercle(0, -2, r * 0.7), couleur, 0, -2, r * 0.7, 2.2);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      trait(c, [[Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46 - 2], [Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68 - 2]], rgb(teinter(couleur, -0.4)), 1.6);
    }
    if (abime >= 1) trait(c, [[-r * 0.95, -r * 0.1], [-r * 0.6, r * 0.08], [-r * 0.68, r * 0.4], [-r * 0.4, r * 0.62]], '#2a1c40', 2.2);
    if (abime >= 2) {
      trait(c, [[r * 0.9, -r * 0.42], [r * 0.52, -r * 0.3], [r * 0.6, r * 0.05], [r * 0.3, r * 0.3]], '#2a1c40', 2.2);
      plat(c, poly([[r * 0.45, r * 0.72], [r * 0.78, r * 0.5], [r * 0.62, r * 0.9]]), '#2a1c40', 0);
    }
    if (n >= 3) { // soldats : 4 casernes aux points cardinaux
      for (let i = 0; i < 4; i++) {
        const x = Math.cos((i * Math.PI) / 2) * r * 1.34;
        const y = Math.sin((i * Math.PI) / 2) * r * 1.34;
        volume(c, boite(x - 7, y - 3, 14, 10, 2), [150, 112, 84], x, y, 8, 1.6);
        volume(c, poly([[x - 9, y - 2], [x, y - 11], [x + 9, y - 2]]), [66, 190, 134], x, y - 5, 8, 1.6);
        plat(c, boite(x - 2, y + 1, 4, 6, 1.5), '#2a1c40', 0);
      }
    }
  }

  #afficherCorps() {
    const ctx = drawingContext;
    const n = this.#niveau;
    const r = this.rayon;
    const part = this.#pv / this.pvMax;
    const abime = part < 0.25 ? 2 : part < 0.6 ? 1 : 0;
    ombre(ctx, this.x, this.y + 12, r * 1.55, r * 1.05);
    sprite(ctx, 'base' + n + abime, r * 1.9, (c) => this.#peindreCorps(c, n, abime), this.x, this.y);
    if (n >= 1) { // zone : 4 cristaux qui pulsent
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const x = this.x + Math.cos(a) * r * 1.02;
        const y = this.y + Math.sin(a) * r * 1.02 - 6;
        halo(ctx, x, y, 11, [190, 240, 255], 0.55 + 0.25 * Math.sin(frameCount * 0.08 + i));
        plat(ctx, poly([[x, y - 8], [x + 4, y], [x, y + 4], [x - 4, y]]), '#dff8ff', 1.4);
      }
    }
  }

  // Fanion au vent, et fumée quand ça va mal
  #afficherDetails() {
    const ctx = drawingContext;
    const { x, y } = this;
    const r = this.rayon;
    const mx = x - r * 0.52;
    const my = y - r * 0.5;
    const vent = Math.sin(frameCount * 0.09) * 3;
    trait(ctx, [[mx, my], [mx, my - 25]], '#e9e2f5', 2, 1.2);
    plat(ctx, poly([[mx, my - 25], [mx + 8, my - 23 + vent * 0.5], [mx + 17, my - 21 + vent], [mx + 8, my - 17 + vent * 0.6], [mx, my - 15]]), '#ff5f72', 1.6);
    const part = this.#pv / this.pvMax;
    if (part >= 0.5) return;
    for (let k = 0; k < (part < 0.25 ? 9 : 5); k++) {
      const v = (frameCount * 0.012 + k * 0.29) % 1;
      const sx = x + Math.sin(k * 3.1) * r * 0.6 + Math.sin(v * 5 + k) * 5;
      const sy = y + Math.cos(k * 1.7) * r * 0.35 - v * 44;
      ctx.globalAlpha = (1 - v) * 0.6;
      plat(ctx, cercle(sx, sy, 4 + v * 7), '#4a3d5c', 0);
      ctx.globalAlpha = 1;
      if (part < 0.25 && v < 0.35) halo(ctx, sx, sy + 3, 7, [255, 120, 40], 1 - v * 2.5);
    }
  }

  afficher() {
    const ctx = drawingContext;
    const r = this.rayon;
    this.#afficherCorps();
    if (this.#niveau >= 2) this.#afficherCharge();
    this.#afficherDetails();
    this.afficherCanon();
    if (this.#niveau >= 5) halo(ctx, this.x, this.y, r * 2, [255, 210, 80], 0.2 + 0.06 * Math.sin(frameCount * 0.05));
    if (this.#bouclier > 0) dessinerBouclier(ctx, this.x, this.y, r + 19, this.#bouclier / BOUCLIER_MAX);
    if (this.#niveau >= 2 && this.#charge >= DELAI_OBUS) halo(ctx, this.x, this.y, r * 1.7, [255, 245, 220], 0.3 + 0.18 * Math.sin(frameCount * 0.2)); // obus prêt

    const haut = this.y - r - 23;
    const part = this.#pv / this.pvMax;
    jauge(ctx, this.x - r, haut, r * 2, 6, part, part > 0.5 ? '#63e07a' : part > 0.25 ? '#ffd23f' : '#ff5466');

    // Étoiles sous la base = son niveau d'amélioration
    for (let i = 0; i < this.#niveau; i++) {
      plat(ctx, reguliers(this.x + (i - (this.#niveau - 1) / 2) * 8, this.y + r + 12, 3.8, 4), '#ffe680', 1.2);
    }
  }

  // Anneau orange qui se remplit pendant la charge de l'obus (plein = prêt)
  #afficherCharge() {
    const ctx = drawingContext;
    const R = this.rayon * 1.3 + 7;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [largeur, couleur] of [[6.5, ENCRE], [3, this.#charge >= DELAI_OBUS ? '#fff0c0' : '#ffab3d']]) {
      ctx.lineWidth = largeur;
      ctx.strokeStyle = couleur;
      ctx.beginPath();
      ctx.arc(this.x, this.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.chargeObus + 0.01);
      ctx.stroke();
    }
    ctx.restore();
  }
}
