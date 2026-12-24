import Tireur from './Tourelle_base.js';
import Son from './Son.js';
import Ennemi from './Ennemi.js';

// Priorité de tir : le plus proche de la tourelle, le plus avancé vers la base (en 0, 0), ou le plus de PV
export const CIBLAGES = ['PROCHE', 'PREMIER', 'COSTAUD'];
const SCORES = [
  (e, t) => dist(t.x, t.y, e.x, e.y),
  (e) => dist(0, 0, e.x, e.y),
  (e) => -e.pv,
];

const NIVEAU_MAX = 5;
const SURCHARGE_CADENCE = 0.4; // Overcharge : délai entre deux tirs x0,4 (soit 2,5x plus de tirs)
const SURCHARGE_DEGATS = 1.5; // Overcharge : +50 % de dégâts
const CHALEUR_MAX = 100; // Monde 2 : à 100 la tourelle surchauffe et cesse de tirer...
const CHALEUR_REPRISE = 30; // ...jusqu'à être redescendue à ce niveau
const REFROIDISSEMENT = 0.45; // refroidissement naturel par frame
const BONUS_CHAUD = 0.6; // Monde 2 : à 100 % de chaleur, +60 % de dégâts...
const CHAUFFE_CHAUD = 0.5; // ...mais chaque tir chauffe +50 % de plus
const REMBOURSEMENT = 0.7; // revente : 70 % de tout l'argent investi (achat + améliorations + élite)
const GAIN_PORTEE = 1.1; // chaque amélioration agrandit le rayon d'attaque de 10 %

// Classe MÈRE des tourelles : nom, prix, niveau, amélioration et dessin en triangle.
// Les filles ne changent que les chiffres (stats, couleur, longueur/largeur du triangle, anneau d'emplacements).
export default class Tourelle extends Tireur {
  #niveau = 1; // [POO] Niveau privé : seules ameliorer() et promouvoir() peuvent le faire monter
  #chaleur = 0; // Monde 2 : jauge de chaleur (inactive tant que chaleurParTir = 0)
  #surchauffe = false;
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
    this.chaleurParTir = 0; //   > 0 : chaleur ajoutée à chaque tir (gimmick du Monde 2)
    this.investi = prixBase; //   argent total dépensé pour cette tourelle (fixé par Jeu à l'achat, augmente avec les améliorations)
    this.emplacement = null; //   emplacement occupé (libéré à la revente)
    this.bonus = { degats: 1, cadence: 1, brule: 0, givre: false }; // Roguelike : effets des serments
    this.ciblage = 0; //   priorité de tir (fixé par Jeu à chaque frame)
    this.viseUneCible = true; //   false pour les tourelles qui agissent sur toute leur zone
    this.capacite = ''; //   seconde capacité débloquée par le statut élite (décrite ici, codée dans creerProjectile/tirer)
  }

  // L'ennemi à portée le mieux classé selon la priorité choisie
  trouverCible(entites, exclue = null) {
    const score = SCORES[this.ciblage];
    let choix = null;
    let meilleur = Infinity;
    for (const e of entites) {
      if (!(e instanceof Ennemi) || e.estMort || e === exclue) continue;
      if (dist(this.x, this.y, e.x, e.y) > this.portee) continue;
      const s = score(e, this);
      if (s < meilleur) {
        meilleur = s;
        choix = e;
      }
    }
    return choix;
  }

  get cadenceEffective() {
    const delai = this.cadence / this.bonus.cadence;
    return Math.max(2, Math.round(this.surcharge ? delai * SURCHARGE_CADENCE : delai));
  }

  creerProjectile(cible) {
    const projectile = super.creerProjectile(cible);
    if (this.bonus.brule > 0) projectile.brule = this.degatsEffectifs * this.bonus.brule;
    if (this.bonus.givre) projectile.ralentit = true;
    return projectile;
  }

  get degatsEffectifs() {
    const base = (this.surcharge ? this.degats * SURCHARGE_DEGATS : this.degats) * this.bonus.degats;
    return this.chaleurParTir > 0 ? base * (1 + (BONUS_CHAUD * this.#chaleur) / CHALEUR_MAX) : base;
  }

  get couleurProjectile() {
    return this.surcharge ? this.couleur : undefined; // projectiles à la couleur de la tourelle
  }

  get chaleur() {
    return this.#chaleur;
  }

  get estSurchauffee() {
    return this.#surchauffe;
  }

  get peutTirer() {
    return !this.#surchauffe;
  }

  apresTir() {
    if (this.chaleurParTir === 0) return;
    this.#chaleur = Math.min(CHALEUR_MAX, this.#chaleur + this.chaleurParTir * (1 + (CHAUFFE_CHAUD * this.#chaleur) / CHALEUR_MAX));
    if (this.#chaleur >= CHALEUR_MAX && !this.#surchauffe) {
      this.#surchauffe = true;
      Son.jouer('surchauffe');
    }
  }

  // Appelé par les tourelles de soutien (Cryo) en plus du refroidissement naturel
  refroidir(quantite) {
    this.#chaleur = Math.max(0, this.#chaleur - quantite);
  }

  mettreAJour(entites) {
    super.mettreAJour(entites);
    if (this.chaleurParTir === 0) return;
    this.refroidir(REFROIDISSEMENT);
    if (this.#surchauffe && this.#chaleur <= CHALEUR_REPRISE) this.#surchauffe = false;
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
  get valeurRevente() {
    return Math.floor(this.investi * REMBOURSEMENT);
  }

  ameliorer() {
    if (this.estAuMax) return;
    this.investi += this.prixAmelioration;
    this.#monter();
  }

  // Passage élite : niveau au-dessus du max + seconde capacité (le paiement et la règle « un par type » sont gérés par Jeu)
  promouvoir() {
    if (!this.peutEtrePromue) return;
    this.investi += this.prixElite;
    this.#monter();
    this.#elite = true;
  }

  #monter() {
    this.#niveau++;
    this.degats *= 1.35;
    this.cadence = Math.max(4, Math.round(this.cadence * 0.85));
    this.chaleurParTir *= 0.9; // les améliorations chauffent un peu moins par tir
    this.portee *= GAIN_PORTEE;
  }

  // Triangle centré sur (x, y), pointe tournée vers `angle` ; `taille` = échelle (1 = taille réelle)
  dessinerTriangle(x, y, angle, taille) {
    const demiLongueur = (this.longueur * taille) / 2;
    const demiLargeur = (this.largeur * taille) / 2;
    push();
    translate(x, y);
    rotate(angle);
    if (this.#elite) {
      stroke(255, 225, 60); // élite : contour jaune
      strokeWeight(3);
      strokeJoin(ROUND);
    } else {
      noStroke();
    }
    fill(...this.couleur);
    triangle(demiLongueur, 0, -demiLongueur, -demiLargeur, -demiLongueur, demiLargeur);
    this.#detailsNiveau(demiLongueur, demiLargeur);
    pop();
  }

  // Détails cumulés : niv. 2 = liseré clair, niv. 4 = propulseurs arrière, niv. 5 = noyau lumineux + contour doré
  #detailsNiveau(dl, dw) {
    const n = this.#niveau;
    if (n >= 2) {
      fill(...this.couleur.map((c) => c + (255 - c) * 0.55));
      noStroke();
      triangle(dl * 0.6, 0, -dl * 0.45, -dw * 0.4, -dl * 0.45, dw * 0.4);
    }
    if (n >= 4) {
      fill(...this.couleur.map((c) => c * 0.55));
      noStroke();
      rect(-dl - 4, -dw - 2, 8, 6, 2);
      rect(-dl - 4, dw - 4, 8, 6, 2);
    }
    if (n >= 5) {
      noStroke();
      fill(255, 255, 255, 220);
      circle(0, 0, 6);
    }
    if (this.#elite) this.dessinerElite((dl * 2) / this.longueur);
  }

  // Redéfini par chaque fille : forme propre à son statut élite (repère déjà tourné vers la cible, `t` = échelle)
  dessinerElite(t) {}

  // Halo pulsant pendant l'Overcharge
  afficherAura() {
    noStroke();
    fill(...this.couleur, 70);
    circle(this.x, this.y, this.rayon * 3.2 * (1 + 0.15 * Math.sin(frameCount * 0.3)));
  }

  afficher() {
    if (this.surcharge) this.afficherAura();
    this.dessinerTriangle(this.x, this.y, this.angle, 1);
    this.afficherNiveau();
    if (this.chaleurParTir > 0) this.#afficherChaleur();
  }

  // Petite jauge sous les points de niveau : jaune -> rouge, rouge clignotant = surchauffe
  #afficherChaleur() {
    const largeur = 26;
    if (this.#chaleur > 50) {
      noStroke();
      fill(255, 80, 40, ((this.#chaleur - 50) / 50) * 70); // halo rouge : tourelle chaude = tourelle puissante
      circle(this.x, this.y, this.rayon * 3);
    }
    const x = this.x - largeur / 2;
    const y = this.y + this.rayon + 13;
    noStroke();
    fill(40);
    rect(x, y, largeur, 4);
    const ratio = this.#chaleur / CHALEUR_MAX;
    if (this.#surchauffe) fill(255, 60, 60, 120 + 130 * Math.abs(Math.sin(frameCount * 0.3)));
    else fill(255, 220 - 160 * ratio, 60);
    rect(x, y, largeur * ratio, 4);
  }

  // Petits points sous la tourelle = son niveau
  afficherNiveau() {
    noStroke();
    fill(this.#elite ? color(255, 215, 80) : color(255, 230, 120));
    for (let i = 0; i < this.#niveau; i++) {
      circle(this.x + (i - (this.#niveau - 1) / 2) * 7, this.y + this.rayon + 7, 4);
    }
  }
}
