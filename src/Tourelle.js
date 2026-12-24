import Tireur from './Tourelle_base.js';
import Son from './Son.js';
import Ennemi from './Ennemi.js';
import { sprite, plat, volume, trait, cercle, boite, reguliers, halo, ombre, jauge, teinter, rgb, ENCRE } from './Art.js';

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

  // ---------- Affichage ----------
  // La tête de la tourelle centrée sur (x, y), tournée vers `angle` ; `taille` = échelle (1 = taille réelle)
  dessinerTriangle(x, y, angle, taille, recul = 0) {
    const ctx = drawingContext;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(taille, taille);
    const cle = 'tete:' + this.nom + ':' + this.#niveau + (this.#elite ? 'e' : '');
    sprite(ctx, cle, this.longueur > 40 ? 42 : 34, (c) => this.peindreTete(c, this.#niveau, this.#elite), -recul * 5, 0);
    this.animer(ctx, recul);
    if (this.#elite) this.dessinerElite(1);
    ctx.restore();
  }

  // Peint la tête (pointée vers la droite) : redéfini par chaque fille
  peindreTete(c, niveau, elite) {
    volume(c, cercle(0, 0, 11), this.couleur, 0, 0, 11);
  }

  // Un canon vu du dessus, avec sa bague de bouche
  peindreCanon(c, x, y, longueur, epaisseur, couleur = [86, 88, 122], bague = this.couleur) {
    volume(c, boite(x, y - epaisseur / 2, longueur, epaisseur, epaisseur * 0.3), couleur, x + longueur / 2, y, epaisseur, 1.8);
    volume(c, boite(x + longueur - 4, y - epaisseur / 2 - 1.5, 5.5, epaisseur + 3, 1.6), bague, x + longueur - 2, y, epaisseur, 1.8);
  }

  // Dôme central commun : liseré (niv. 2), plaques (niv. 3), rivets (niv. 4), noyau (niv. 5 = dessiné par animer)
  peindreDome(c, r, niveau, elite, x = 0) {
    if (niveau >= 3) for (const s of [-1, 1]) volume(c, boite(x - 7, s * r - 3.5, 13, 7, 2.5), teinter(this.couleur, -0.3), x, s * r, 7, 1.6);
    volume(c, cercle(x, 0, r), this.couleur, x, 0, r, 2.2);
    if (niveau >= 2) {
      c.beginPath();
      c.arc(x, 0, r * 0.62, 0, Math.PI * 2);
      c.lineWidth = 1.5;
      c.strokeStyle = rgb(teinter(this.couleur, 0.55));
      c.stroke();
    }
    if (niveau >= 4) for (let k = 0; k < 4; k++) plat(c, cercle(x + Math.cos(k * 1.57 + 0.78) * r * 0.78, Math.sin(k * 1.57 + 0.78) * r * 0.78, 1.5), '#fff6dd', 0.8);
    if (elite) plat(c, reguliers(x, 0, r * 0.42, 5), '#ffd84a', 1.4);
    else plat(c, cercle(x, 0, r * 0.3), ENCRE, 0);
  }

  // Effets propres à un type, dessinés chaque image dans le repère tourné (mis à l'échelle)
  animer(ctx, recul) {
    if (this.#niveau >= 5 && !this.#elite) halo(ctx, 0, 0, 9, [255, 255, 255], 0.75);
    if (recul > 0.55) {
      const bout = (this.longueur * 0.9 + 6) - recul * 5;
      halo(ctx, bout, 0, 15 * recul, [255, 190, 80], 1);
      halo(ctx, bout, 0, 7 * recul, [255, 250, 200], 1);
    }
  }

  // Redéfini par chaque fille : animation propre à son statut élite (repère déjà tourné vers la cible)
  dessinerElite(t) {}

  // Partie fixe (ne tourne pas) : ombre, socle à la couleur du type (doré pour l'élite) et pierres de niveau
  afficherSocle() {
    const niveau = this.#niveau;
    const elite = this.#elite;
    const r = this.rayon;
    sprite(drawingContext, 'socle:' + this.nom + ':' + niveau + (elite ? 'e' : '') + Math.round(r), r + 16, (c) => {
      ombre(c, 0, 6, r + 9, r + 3);
      volume(c, reguliers(0, 2.5, r + 3, 8, Math.PI / 8), [74, 68, 100], 0, 2, r + 3, 2);
      volume(c, reguliers(0, 0, r + 2, 8, Math.PI / 8), [156, 148, 176], 0, 0, r + 3, 1.8);
      c.beginPath();
      c.arc(0, 0, r - 1.5, 0, Math.PI * 2);
      c.lineWidth = 3;
      c.strokeStyle = elite ? '#ffd84a' : rgb(this.couleur);
      c.stroke();
      for (let i = 0; i < niveau; i++) plat(c, reguliers((i - (niveau - 1) / 2) * 6.5, r + 8, 3, 4), elite ? '#ffb52e' : '#ffe680', 1.2);
    }, this.x, this.y);
  }

  // Halo pulsant pendant l'Overcharge
  afficherAura() {
    const p = Math.sin(frameCount * 0.3);
    halo(drawingContext, this.x, this.y, this.rayon * 2.7 * (1 + 0.1 * p), this.couleur, 0.6 + 0.15 * p);
    for (let k = 0; k < 3; k++) {
      const a = frameCount * 0.12 + k * 2.1;
      halo(drawingContext, this.x + Math.cos(a) * (this.rayon + 9), this.y + Math.sin(a) * (this.rayon + 9), 5, this.couleur, 1);
    }
  }

  afficher() {
    if (this.surcharge) this.afficherAura();
    this.afficherSocle();
    this.dessinerTriangle(this.x, this.y, this.angle, 1, this.recul[0]);
    if (this.chaleurParTir > 0) this.#afficherChaleur();
  }

  // Petite jauge sous les points de niveau : jaune -> rouge, rouge clignotant = surchauffe
  #afficherChaleur() {
    const ctx = drawingContext;
    const ratio = this.#chaleur / CHALEUR_MAX;
    if (this.#chaleur > 50) halo(ctx, this.x, this.y, this.rayon * 2.1, [255, 70, 30], (ratio - 0.5) * 1.2); // tourelle chaude = tourelle puissante
    const clignote = this.#surchauffe ? 0.55 + 0.45 * Math.abs(Math.sin(frameCount * 0.3)) : 1;
    const couleur = this.#surchauffe ? rgb([255, 60, 60], clignote) : rgb([255, 220 - 160 * ratio, 60]);
    jauge(ctx, this.x - 13, this.y + this.rayon + 13, 26, 3.5, ratio, couleur);
  }
}
