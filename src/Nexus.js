import Tireur from './Tourelle_base.js';
import Ennemi from './Ennemi.js';
import Soldat from './Soldat.js';
import Obus from './Obus.js';
import Onde from './Onde.js';
import TirNexus from './TirNexus.js';
import Son from './Son.js';
import Effets from './Effets.js';
import Qualite from './Qualite.js';
import { BRANCHES, EFFETS, PAR_BRANCHE, PAR_ID } from './AmeliorationsNexus.js';
import { sprite, plat, volume, trait, cercle, poly, reguliers, halo, ombre, jauge, teinter, rgb, dessinerBouclier, ENCRE } from './Art.js';

const RAYON = 30;
const DELAI_EPINES = 15; // frames entre deux ticks de l'aura de contact
const DELAI_BOUCLIER = 180; // frames sans dégâts avant que le bouclier se recharge
const ORBITE_DRONES = RAYON + 38;
const PORTEE_DRONE = 210;
const DELAI_DRONE = 55;
const PORTEE_FRAPPE = 850; // comme l'artillerie de la base classique
const PORTEE_MIN_FRAPPE = 110;
const MAX_FRAPPE_ZONE = 90; // rayon de ZoneDegats (sert à choisir le plus gros groupe)

// La base du Monde 3. Aucune tourelle : elle est la seule à défendre, et tout ce qu'elle fait vient de l'arbre
// d'améliorations (AmeliorationsNexus.js). Elle a la même interface que Base (pv, pvMax, recevoirDegats, rayon...),
// donc les ennemis et Jeu n'ont rien à savoir de plus.
export default class Nexus extends Tireur {
  #pv = 100; // [POO] PV privés : seuls recevoirDegats(), le soin des Nanites et le Blindage les modifient
  #niveaux = {}; // id d'amélioration -> niveau (privé : seule acheter() les fait monter)
  #bouclier = 0;
  #sansDegats = 0;
  #age = 0;
  #drones = []; // { recharge } : un par drone orbital
  #attenteGel = 0;
  #chargeFrappe = 0;
  #attenteSoldat = 0;
  #surRestant = 0; // Surcharge du Nexus : frames d'effet restantes
  #surAttente = 0; // ... puis recharge
  #progression = [0, 0, 0, 0]; // 0 -> 1 par branche (sert à l'anneau coloré autour de la base)

  constructor(x, y) {
    super(x, y, RAYON, EFFETS.portee(0), EFFETS.cadence(0), EFFETS.degats(0));
    this.pvMax = EFFETS.pvMax(0);
    this.sonTir = 'tirBase';
  }

  // ---------- Lecture ----------
  get estBase() {
    return true; // les ennemis à distance (Artilleur) la retrouvent grâce à ça
  }

  get pv() {
    return this.#pv;
  }

  get bouclier() {
    return this.#bouclier;
  }

  get bouclierMax() {
    return EFFETS.bouclier(this.niveau('bouclier'));
  }

  get estAuMax() {
    return true; // pas d'amélioration « classique » de la base : tout passe par le panneau du Nexus
  }

  get multRecompense() {
    return EFFETS.gains(this.niveau('recycleur'));
  }

  get bonusVague() {
    return EFFETS.prime(this.niveau('prime'));
  }

  // Intérêts de fin de vague : un pourcentage de l'argent en banque, plafonné
  interets(argent) {
    const n = this.niveau('interets');
    return n === 0 ? 0 : Math.min(30 * n, Math.floor(argent * EFFETS.interets(n)));
  }

  get surchargeActive() {
    return this.#surRestant > 0;
  }

  get surchargePrete() {
    return this.niveau('surcharge') > 0 && !this.surchargeActive && this.#surAttente === 0;
  }

  // 0 -> 1 : durée restante pendant l'effet, remplissage pendant la recharge
  get surchargeProgression() {
    const n = this.niveau('surcharge');
    if (n === 0) return 0;
    return this.surchargeActive ? this.#surRestant / EFFETS.dureeSurcharge(n) : 1 - this.#surAttente / EFFETS.rechargeSurcharge(n);
  }

  get degatsEffectifs() {
    return this.degats * (this.surchargeActive ? 1.5 : 1);
  }

  get cadenceEffective() {
    return this.cadence / (this.surchargeActive ? 2 : 1);
  }

  niveau(id) {
    return this.#niveaux[id] ?? 0;
  }

  estMax(id) {
    return this.niveau(id) >= PAR_ID[id].max;
  }

  // Amélioration débloquée ? (certaines demandent un niveau minimum dans une autre)
  debloquee(id) {
    const requis = PAR_ID[id].requiert;
    return requis === null || this.niveau(requis[0]) >= requis[1];
  }

  peutAcheter(id) {
    return !this.estMax(id) && this.debloquee(id);
  }

  // Prix du niveau suivant, avec la remise du Négociateur
  prix(id) {
    const def = PAR_ID[id];
    return Math.max(1, Math.round(def.prix(this.niveau(id)) * EFFETS.remise(this.niveau('negociateur'))));
  }

  // 0 -> 1 : part des niveaux d'une branche déjà achetés
  progressionBranche(b) {
    return this.#progression[b];
  }

  // ---------- Achat (le paiement est géré par Jeu) ----------
  acheter(id) {
    if (!this.peutAcheter(id)) return;
    this.#niveaux[id] = this.niveau(id) + 1;
    const n = this.niveau(id);
    if (id === 'puissance') this.degats = EFFETS.degats(n);
    else if (id === 'cadence') this.cadence = EFFETS.cadence(n);
    else if (id === 'portee') this.portee = EFFETS.portee(n);
    else if (id === 'blindage') {
      const gain = EFFETS.pvMax(n) - this.pvMax;
      this.pvMax += gain;
      this.#pv += gain; // le blindage ajoute des PV max ET les remplit d'autant
    } else if (id === 'bouclier') this.#bouclier += EFFETS.bouclier(n) - EFFETS.bouclier(n - 1);
    else if (id === 'drones') this.#drones.push({ recharge: Math.round(Math.random() * DELAI_DRONE) });
    else if (id === 'frappe' && n === 1) this.#chargeFrappe = 0;
    this.#progression = BRANCHES.map((_, b) => {
      let niveaux = 0;
      let max = 0;
      for (const a of PAR_BRANCHE[b]) {
        niveaux += this.niveau(a.id);
        max += a.max;
      }
      return niveaux / max;
    });
  }

  // ---------- Dégâts reçus ----------
  recevoirDegats(degats) {
    if (this.estMort || degats <= 0) return;
    this.#sansDegats = 0;
    if (this.#bouclier > 0) {
      const absorbe = Math.min(this.#bouclier, degats);
      this.#bouclier -= absorbe;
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

  // ---------- Surcharge du Nexus (touche Q) ----------
  activerSurcharge() {
    if (!this.surchargePrete) return false;
    this.#surRestant = EFFETS.dureeSurcharge(this.niveau('surcharge'));
    Son.jouer('surcharge');
    return true;
  }

  // ---------- Mise à jour ----------
  mettreAJour(entites) {
    this.#age++;
    this.recharge = Math.max(0, this.recharge - 1);
    this.recul[0] *= 0.85;
    if (this.#surRestant > 0) {
      if (--this.#surRestant === 0) this.#surAttente = EFFETS.rechargeSurcharge(this.niveau('surcharge'));
    } else if (this.#surAttente > 0) {
      this.#surAttente--;
    }
    this.#entretien();
    this.#tirPrincipal(entites);
    this.#tirDrones(entites);
    this.#gel(entites);
    this.#frappe(entites);
    this.#legion(entites);
    this.#epines(entites);
  }

  // Nanites (soin) + recharge du bouclier
  #entretien() {
    if (this.estMort) return;
    const nanites = this.niveau('nanites');
    if (nanites > 0 && this.#pv < this.pvMax) this.#pv = Math.min(this.pvMax, this.#pv + EFFETS.regen(nanites));
    const max = this.bouclierMax;
    if (this.#bouclier < max && ++this.#sansDegats > DELAI_BOUCLIER) {
      this.#bouclier = Math.min(max, this.#bouclier + 0.12 + 0.03 * this.niveau('bouclier'));
    }
  }

  // Les N ennemis les plus proches de (x, y) dans la portée, du plus proche au plus loin
  #cibles(entites, n, portee, x = this.x, y = this.y) {
    const liste = [];
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= portee) liste.push([d, e]);
    }
    if (liste.length > 1) liste.sort((a, b) => a[0] - b[0]);
    return liste.slice(0, n).map((c) => c[1]);
  }

  #tirPrincipal(entites) {
    const cibles = this.#cibles(entites, EFFETS.nbTirs(this.niveau('multitir')), this.portee);
    if (cibles.length === 0) return;
    this.angle = Math.atan2(cibles[0].y - this.y, cibles[0].x - this.x);
    if (this.recharge > 0) return;
    const perce = EFFETS.perce(this.niveau('perforant'));
    const rebonds = EFFETS.rebonds(this.niveau('arc'));
    const chanceCrit = EFFETS.crit(this.niveau('critique'));
    for (const cible of cibles) {
      const crit = Math.random() < chanceCrit;
      entites.push(new TirNexus(this.x, this.y, cible, this.degatsEffectifs * (crit ? 3 : 1), { crit, perce, rebonds }));
    }
    this.recul[0] = 1;
    Son.jouer(this.sonTir);
    this.recharge = this.cadenceEffective;
  }

  // Position d'un drone sur son orbite
  positionDrone(i) {
    const a = this.#age * 0.035 + (i / this.#drones.length) * Math.PI * 2;
    return { x: this.x + Math.cos(a) * ORBITE_DRONES, y: this.y + Math.sin(a) * ORBITE_DRONES };
  }

  // Drones orbitaux : chacun tire de son côté, à mi-dégâts
  #tirDrones(entites) {
    const rythme = this.surchargeActive ? 2 : 1;
    this.#drones.forEach((drone, i) => {
      drone.recharge -= rythme;
      if (drone.recharge > 0) return;
      const { x, y } = this.positionDrone(i);
      const [cible] = this.#cibles(entites, 1, PORTEE_DRONE, x, y);
      if (!cible) return;
      entites.push(new TirNexus(x, y, cible, this.degats * 0.5, { perce: EFFETS.perce(this.niveau('perforant')), couleur: [190, 150, 255] }));
      Son.jouer('drone');
      drone.recharge = DELAI_DRONE;
    });
  }

  // Impulsion gel : onde périodique qui ralentit tous les ennemis proches
  #gel(entites) {
    const n = this.niveau('gel');
    if (n === 0) return;
    if (++this.#attenteGel < EFFETS.delaiGel(n)) return;
    const rayon = EFFETS.rayonGel(n);
    let touches = 0;
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      if (dist(this.x, this.y, e.x, e.y) <= rayon + e.rayon) {
        e.ralentir();
        touches++;
      }
    }
    if (touches === 0 && this.#attenteGel < EFFETS.delaiGel(n) * 2) return; // rien à geler : l'impulsion attend
    this.#attenteGel = 0;
    entites.push(new Onde(this.x, this.y, rayon, [110, 190, 255]));
    Son.jouer('gel');
  }

  // Frappe orbitale : le même laser blanc que l'artillerie de la base classique, sur le plus gros groupe
  #frappe(entites) {
    const n = this.niveau('frappe');
    if (n === 0) return;
    const delai = EFFETS.delaiFrappe(n);
    this.#chargeFrappe = Math.min(delai, this.#chargeFrappe + 1);
    if (this.#chargeFrappe < delai) return;
    const cible = this.#choisirZone(entites);
    if (cible === null) return; // chargée : part dès qu'un groupe est à portée
    entites.push(new Obus(this.x, this.y, cible.x + cible.vx * Obus.DUREE_VOL, cible.y + cible.vy * Obus.DUREE_VOL));
    Son.jouer('obusCharge'); // le départ et la chute ont leurs propres sons (voir Obus)
    this.#chargeFrappe = 0;
  }

  #choisirZone(entites) {
    const ennemis = entites.filter((e) => e instanceof Ennemi && !e.estMort);
    let meilleur = null;
    let score = 0;
    for (const ennemi of ennemis) {
      const d = dist(this.x, this.y, ennemi.x, ennemi.y);
      if (d > PORTEE_FRAPPE || d < PORTEE_MIN_FRAPPE) continue;
      let voisins = 0;
      for (const autre of ennemis) {
        if (dist(ennemi.x, ennemi.y, autre.x, autre.y) <= MAX_FRAPPE_ZONE) voisins++;
      }
      if (voisins > score) {
        score = voisins;
        meilleur = ennemi;
      }
    }
    return meilleur;
  }

  // Légion : des soldats (les mêmes que la base classique) qui bloquent et frappent les ennemis
  #legion(entites) {
    const n = this.niveau('legion');
    if (n === 0) return;
    let vivants = 0;
    for (const e of entites) if (e instanceof Soldat && !e.estMort) vivants++;
    if (vivants >= EFFETS.maxSoldats(n)) return;
    if (++this.#attenteSoldat < EFFETS.delaiSoldat(n)) return;
    this.#attenteSoldat = 0;
    const a = Math.random() * Math.PI * 2;
    entites.push(new Soldat(this.x + Math.cos(a) * this.rayon, this.y + Math.sin(a) * this.rayon, this.x, this.y));
    Son.jouer('soldat');
  }

  // Épines : tout ennemi collé à la base subit des dégâts (qui ignorent l'armure)
  #epines(entites) {
    const n = this.niveau('epines');
    if (n === 0 || this.#age % DELAI_EPINES !== 0) return;
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort) continue;
      if (dist(this.x, this.y, e.x, e.y) <= this.rayon + e.rayon + 8) e.recevoirDegats(EFFETS.epines(n) + 0.01 * e.pvMax, true);
    }
  }

  // ---------- Affichage ----------
  afficherPortee() {
    super.afficherPortee();
    push();
    noFill();
    stroke(190, 150, 255, 90);
    strokeWeight(1);
    if (this.#drones.length > 0) circle(this.x, this.y, ORBITE_DRONES * 2);
    pop();
  }

  afficher() {
    const ctx = drawingContext;
    const r = this.rayon;
    const progres = (this.#progression[0] + this.#progression[1] + this.#progression[2] + this.#progression[3]) / 4;
    const couleur = [60 + 195 * progres, 160 + 55 * progres, 200 - 110 * progres];
    const age = this.#age;
    ctx.save();

    // Portée : un fin cercle toujours visible (on s'en sert pour viser les Artilleurs)
    ctx.strokeStyle = 'rgba(120,230,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -age * 0.15;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.portee, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ombre(ctx, this.x, this.y + 10, r * 1.6, r * 1.1);

    // Anneau des 4 branches : chaque quart se remplit avec les niveaux achetés dans la branche
    ctx.lineCap = 'round';
    BRANCHES.forEach((b, i) => {
      const debut = -Math.PI / 2 + (i * Math.PI) / 2 + 0.14;
      const fin = debut + Math.PI / 2 - 0.28;
      const arc = (jusqua, largeur, style) => {
        ctx.lineWidth = largeur;
        ctx.strokeStyle = style;
        ctx.beginPath();
        ctx.arc(this.x, this.y, r + 13, debut, jusqua);
        ctx.stroke();
      };
      arc(fin, 8, ENCRE);
      arc(fin, 4.5, rgb(b.couleur, 0.25));
      if (this.#progression[i] > 0) arc(debut + (fin - debut) * this.#progression[i], 4.5, rgb(b.couleur));
    });

    // Épines : pointes de métal vivant autour du socle
    if (this.niveau('epines') > 0) {
      const pointes = 6 + this.niveau('epines') * 2;
      for (let k = 0; k < pointes; k++) {
        const a = (k / pointes) * Math.PI * 2 + age * 0.01;
        plat(ctx, poly([
          [this.x + Math.cos(a - 0.11) * (r - 1), this.y + Math.sin(a - 0.11) * (r - 1)],
          [this.x + Math.cos(a) * (r + 10), this.y + Math.sin(a) * (r + 10)],
          [this.x + Math.cos(a + 0.11) * (r - 1), this.y + Math.sin(a + 0.11) * (r - 1)],
        ]), '#62e0b8', 1.4);
      }
    }

    // Surcharge : halo doré qui pulse
    if (this.surchargeActive) halo(ctx, this.x, this.y, r * 2.8, [255, 210, 80], 0.7 + 0.2 * Math.sin(age * 0.3));

    // Socle hexagonal et cœur de cristal, de plus en plus doré avec les achats
    sprite(ctx, 'nexus:socle', r + 8, (c) => {
      volume(c, reguliers(0, 4, r, 6), [52, 52, 92], 0, 4, r, 2.4);
      volume(c, reguliers(0, 0, r, 6), [112, 118, 166], 0, 0, r, 2.4);
      volume(c, reguliers(0, 0, r * 0.72, 6), [44, 46, 86], 0, 0, r * 0.72, 1.8);
      for (let k = 0; k < 6; k++) plat(c, cercle(Math.cos((k * Math.PI) / 3) * r * 0.86, Math.sin((k * Math.PI) / 3) * r * 0.86, 2.2), '#9ff3ff', 1);
    }, this.x, this.y);
    halo(ctx, this.x, this.y, r * (1.25 + 0.5 * progres), couleur, 0.45 + 0.15 * Math.sin(age * 0.08));
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + age * 0.004;
      trait(ctx, [[this.x + Math.cos(a) * r * 0.5, this.y + Math.sin(a) * r * 0.5], [this.x + Math.cos(a) * r * 0.68, this.y + Math.sin(a) * r * 0.68]], rgb(couleur), 3, 0.8);
    }

    // Canon avec recul et flash
    const recul = this.recul[0] * 5;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    sprite(ctx, 'nexus:canon', 46, (c) => {
      volume(c, poly([[4, -6], [36, -4], [36, 4], [4, 6]]), [198, 206, 236], 20, 0, 7, 2);
      volume(c, poly([[31, -6.5], [42, -5], [42, 5], [31, 6.5]]), [110, 225, 255], 36, 0, 7, 2);
    }, -recul, 0);
    if (this.recul[0] > 0.55) {
      halo(ctx, 48 - recul, 0, 18 * this.recul[0], [120, 220, 255], 1);
      halo(ctx, 48 - recul, 0, 8 * this.recul[0], [255, 255, 255], 1);
    }
    ctx.restore();

    const cy = this.y + Math.sin(age * 0.05) * 1.5;
    const cristal = poly([[this.x, cy - 17], [this.x + 11, cy - 3], [this.x + 7, cy + 11], [this.x - 7, cy + 11], [this.x - 11, cy - 3]]);
    volume(ctx, cristal, couleur, this.x, cy - 2, 14, 2.2);
    trait(ctx, [[this.x, cy - 16], [this.x - 3, cy - 2], [this.x - 2, cy + 10]], rgb(teinter(couleur, 0.6), 0.9), 1.4);
    trait(ctx, [[this.x - 10, cy - 3], [this.x - 3, cy - 2], [this.x + 10, cy - 3]], rgb(teinter(couleur, 0.6), 0.7), 1.2);
    halo(ctx, this.x, cy - 2, 9 + 2 * Math.sin(age * 0.11), [255, 255, 255], 0.55);

    // Drones orbitaux
    this.#drones.forEach((_, i) => {
      const p = this.positionDrone(i);
      ombre(ctx, p.x, p.y + 14, 9, 4, 0.7);
      halo(ctx, p.x, p.y, 17, [170, 130, 255], 0.7);
      for (const s of [-1, 1]) plat(ctx, poly([[p.x + s * 3, p.y - 3], [p.x + s * 12, p.y - 6 + Math.sin(age * 0.3 + i) * 3], [p.x + s * 4, p.y + 3]]), '#8d74d8', 1.3);
      volume(ctx, cercle(p.x, p.y, 6), [216, 196, 255], p.x, p.y, 6, 1.6);
      plat(ctx, cercle(p.x, p.y, 2.3), '#ff6ad5', 0.8);
    });

    // Bouclier
    if (this.#bouclier > 0) dessinerBouclier(ctx, this.x, this.y, r + 22, this.#bouclier / this.bouclierMax);

    // Barre de vie (sous la base : les drones tournent au-dessus)
    const part = this.#pv / this.pvMax;
    jauge(ctx, this.x - r, this.y + r + 25, r * 2, 6, part, part > 0.5 ? '#63e07a' : part > 0.25 ? '#ffd23f' : '#ff5466');
    ctx.restore();
  }
}
