import Base from './Base.js';
import Nexus from './Nexus.js';
import Tireur from './Tourelle_base.js';
import Tourelle, { CIBLAGES } from './Tourelle.js';
import { MONDES } from './Mondes.js';
import Emplacement from './Emplacement.js';
import Projectile from './Projectile.js';
import Ennemi from './Ennemi.js';
import Vagues from './Vagues.js';
import Interface, { VITESSES } from './Interface.js';
import Surcharge from './Surcharge.js';
import Particule from './Particule.js';
import Son from './Son.js';
import Decor from './Decor.js';
import Qualite from './Qualite.js';
import Progression, { DERNIER_MONDE_HISTOIRE } from './Progression.js';
import Rendu3D from './Rendu3D.js';
import Effets from './Effets.js';
import Roguelike, { VAGUE_NEMESIS } from './Roguelike.js';
import { AMELIORATIONS, BRANCHES, PAR_ID } from './AmeliorationsNexus.js';

const ETATS = ['INTRO', 'NAVIGATION', 'CONSTRUCTION', 'PAUSE', 'GAME_OVER', 'VICTOIRE', 'PACTE'];
const ZOOM_MIN = 0.3; // dézoom maximum
const ZOOM_MAX = 2;
const PAS_ZOOM = 1.15;
const BUDGET_MS = 30; // à x5 / x10, on arrête de simuler si l'image prend trop de temps (le jeu ralentit au lieu de geler)
const TAILLE_REFERENCE = 900; // le monde est dessiné à l'échelle min(largeur, hauteur) / 900
const HAUSSE_PRIX = 1.08; // chaque tourelle d'un type rend la suivante du même type 8 % plus chère

const TOUCHES_SURCHARGE = ['q', 'w', 'e', 'r', 'z', 'i', 'o', 'j']; // une touche par type (même ordre que le catalogue)
const PRIME_PAR_SECONDE = 3; // vague lancée en avance : bonus par seconde sautée
const CLE_RECORD = 'defendsLaBaseRecord'; // + numéro du monde (le Monde 1 garde l'ancienne clé)

function cleRecord(monde) {
  return monde === 1 ? CLE_RECORD : CLE_RECORD + monde;
}

function lireRecord(monde) {
  try {
    return Number(localStorage.getItem(cleRecord(monde))) || 0;
  } catch {
    return 0; // stockage indisponible : pas de record sauvegardé
  }
}

// Chef d'orchestre : machine à états (FSM), argent, vagues et boucle polymorphe.
// Le monde a la base pour origine (0, 0) : le jeu s'adapte à toutes les tailles d'écran.
export default class Jeu {
  #etat; // [POO] État courant de la FSM (un seul à la fois)
  surRecommencer = () => {}; // branchés par sketch.js : menu pause
  surQuitter = () => {};
  #etatAvantPause = 'NAVIGATION'; // état à retrouver à la reprise
  #argent; // [POO] Argent privé
  #vitesse; // [POO] Vitesse d'exécution (x1, x2, x3, x5, x10), modifiable uniquement via le setter
  #zoom = 1; // [POO] Zoom de la caméra (purement visuel : le gameplay ne change pas)
  #argentInfini = false; // touche de test A
  #tueurInstantane = false; // touche de test K
  #pauseSurPacte = false;
  #nemesisLancee = false;
  #nemesisAbattue = false; // le don gratuit attend la fin de la vague
  #tueur = null; // dernier ennemi à avoir frappé la base jusqu'à la détruire
  #vagueAnnoncee = 0; // dernière vague annoncée par un son
  #delaiAlerte = 0; // frames avant le prochain bip « base presque détruite »

  // `intro` : affiche l'écran d'introduction du monde (désactivé quand on rejoue avec R)
  constructor(monde = 1, intro = true) {
    this.monde = monde; // numéro du monde (1, 2, 3 ou 4 = Mode Infini) : décide tourelles, ennemis, vagues et décor
    this.config = MONDES[monde];
    Progression.atteindreMonde(monde); // mode Histoire : on retient le monde le plus loin atteint
    this.decor = new Decor(this.config.decor, this.config.fond);
    this.#etat = intro && this.config.intro ? 'INTRO' : 'NAVIGATION';
    this.#argent = this.config.argentDepart;
    this.#vitesse = 1;
    this.base = this.config.nexus ? new Nexus(0, 0) : new Base(0, 0); // Monde 3 : la base est le Nexus
    this.entites = [this.base]; // UN SEUL tableau pour toute la population
    this.vagues = new Vagues(this.config.vagues);
    this.ui = new Interface();
    this.ui.modeNexus = Boolean(this.config.nexus); // Monde 3 : panneau d'améliorations à la place des cartes de tourelles
    // Un exemplaire de chaque tourelle : sert de modèle (prix, stats) et de tourelle fantôme
    this.catalogue = this.config.tourelles();
    this.catalogue.forEach((modele) => this.#appliquerReglages(modele)); // réglages propres au monde (Mode Infini)
    this.ui.sansConstruction = this.catalogue.length === 0; // Monde 3 : ni cartes ni mode construction
    this.ui.panneauNexusGauche = this.catalogue.length > 0 && Boolean(this.config.nexus); // Mode Infini : panneau du Nexus à gauche, les cartes occupent le bas
    this.ui.nbCartes = Math.max(1, this.catalogue.length);
    this.indexModele = 0;
    this.surcharges = this.catalogue.map(() => new Surcharge()); // une Overcharge par type
    this.zones = this.catalogue.map((m) => m.prixZone === 0); // zone débloquée ? (certaines sont à acheter)
    this.vagueBonus = 0; // dernière vague dont le bonus a été versé
    this.elites = this.catalogue.map(() => false); // une tourelle élite max par type
    this.ciblages = this.catalogue.map(() => 0); // priorité de tir par type (index dans CIBLAGES)
    this.record = lireRecord(monde);
    this.nouveauRecord = false;
    this.emplacements = this.#creerEmplacements();
    this.run = this.config.roguelike ? new Roguelike(this) : null;
    this.run?.commencer();
  }

  // Roguelike : un modèle vient d'être ajouté au catalogue
  nouveauType() {
    this.surcharges.push(new Surcharge());
    this.zones.push(true);
    this.elites.push(false);
    this.ciblages.push(0);
    this.ui.nbCartes = this.catalogue.length;
    this.ui.sansConstruction = false;
  }

  terminerPacte() {
    this.etat = this.#etatAvantPause;
  }

  get etat() {
    return this.#etat;
  }

  // Nom court du monde suivant (« Monde 2 », « Mode Infini »...) pour l'écran de victoire
  get nomMondeSuivant() {
    return MONDES[this.monde + 1]?.nomCourt ?? 'Monde ' + (this.monde + 1);
  }

  // Dernier monde de l'Histoire : le finir débloque les autres modes
  get estFinHistoire() {
    return this.monde === DERNIER_MONDE_HISTOIRE;
  }

  get estDernierMonde() {
    return !MONDES[this.monde + 1];
  }

  set etat(nouvelEtat) {
    if (!ETATS.includes(nouvelEtat)) {
      console.warn('État inconnu : ' + nouvelEtat);
      return;
    }
    this.#etat = nouvelEtat;
  }

  get vitesse() {
    return this.#vitesse;
  }

  // [POO] Setter validant : seules les vitesses x1, x2 et x3 sont acceptées
  set vitesse(nouvelleVitesse) {
    if (!VITESSES.includes(nouvelleVitesse)) return;
    this.#vitesse = nouvelleVitesse;
  }

  get etatAvantPause() {
    return this.#etatAvantPause;
  }

  get argent() {
    return this.#argent;
  }

  get argentInfini() {
    return this.#argentInfini;
  }

  get tueurInstantane() {
    return this.#tueurInstantane;
  }

  gagner(montant) {
    this.#argent += montant;
  }

  // Renvoie true si le paiement a eu lieu (toujours vrai en argent infini)
  depenser(montant) {
    if (this.#argentInfini) return true;
    if (montant > this.#argent) return false;
    this.#argent -= montant;
    return true;
  }

  // ---------- Monde / écran ----------
  get echelleBase() {
    return Math.min(width, height) / TAILLE_REFERENCE; // sert aussi à placer l'apparition des ennemis
  }

  get echelle() {
    return this.echelleBase * this.#zoom;
  }

  get zoom() {
    return this.#zoom;
  }

  // [POO] Setter validant : le zoom reste entre ZOOM_MIN et ZOOM_MAX
  set zoom(valeur) {
    this.#zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, valeur));
  }

  zoomer(facteur) {
    this.zoom = this.#zoom * facteur;
  }

  // Position de la souris dans le monde : en 3D, c'est le point du sol visé par le rayon de la caméra
  get sourisX() {
    return Rendu3D.actif ? Rendu3D.sourisMonde.x : (mouseX - width / 2) / this.echelle;
  }

  get sourisY() {
    return Rendu3D.actif ? Rendu3D.sourisMonde.y : (mouseY - height / 2) / this.echelle;
  }

  get modele() {
    return this.catalogue[this.indexModele];
  }

  // Ennemis vivants à l'écran
  get ennemisSurTerrain() {
    let total = 0;
    for (const entite of this.entites) {
      if (entite instanceof Ennemi && !entite.estMort) total++;
    }
    return total;
  }

  get ennemisRestants() {
    return this.vagues.restants + this.ennemisSurTerrain;
  }

  // Nombre de tourelles déjà posées pour un type du catalogue
  nbPosees(indexType) {
    let total = 0;
    for (const entite of this.entites) {
      if (entite instanceof Tourelle && entite.indexType === indexType) total++;
    }
    return total;
  }

  // Plafond du type atteint : plus de pose possible
  estPlein(indexType) {
    return this.nbPosees(indexType) >= this.catalogue[indexType].maximum;
  }

  // Nombre de tourelles du type qui débloque son Overcharge / l'élite (monde à emplacements libres : 3 suffisent)
  seuil(indexType) {
    const max = this.catalogue[indexType].maximum;
    return this.config.placementLibre ? Math.min(3, max) : max;
  }

  estComplet(indexType) {
    return this.nbPosees(indexType) >= this.seuil(indexType);
  }

  // Toutes les tourelles posées du type sont au niveau max ?
  toutesAuMax(indexType) {
    for (const entite of this.entites) {
      if (entite instanceof Tourelle && entite.indexType === indexType && !entite.estAuMax) return false;
    }
    return true;
  }

  // Passage élite possible : type complet, toutes ses tourelles au max, et pas encore d'élite
  eliteDisponible(indexType) {
    return this.estComplet(indexType) && this.toutesAuMax(indexType) && !this.elites[indexType];
  }

  // Le prix grimpe doucement (exponentiel) avec le nombre de tourelles du même type déjà posées
  prixTourelle(indexType) {
    return Math.round(this.catalogue[indexType].prixBase * HAUSSE_PRIX ** this.nbPosees(indexType) * (this.run?.mods.cout ?? 1));
  }

  // Un anneau d'emplacements par type, centré sur la base (Rafale au plus près, Sniper au plus loin)
  #creerEmplacements() {
    const emplacements = [];
    if (this.config.placementLibre) {
      // Monde 2 : des emplacements communs (indexType -1 = tout type accepté)
      this.config.anneaux.forEach(([rayon, nombre], k) => {
        for (let i = 0; i < nombre; i++) {
          const angle = ((i + (k % 2) * 0.5) / nombre) * Math.PI * 2 - Math.PI / 2;
          emplacements.push(new Emplacement(this.base.x + Math.cos(angle) * rayon, this.base.y + Math.sin(angle) * rayon, -1));
        }
      });
      return emplacements;
    }
    this.catalogue.forEach((modele, indexType) => {
      for (let i = 0; i < modele.maximum; i++) {
        const angle = (i / modele.maximum) * Math.PI * 2 - Math.PI / 2;
        emplacements.push(
          new Emplacement(
            this.base.x + Math.cos(angle) * modele.rayonAnneau,
            this.base.y + Math.sin(angle) * modele.rayonAnneau,
            indexType
          )
        );
      }
    });
    return emplacements;
  }

  // ---------- Entrées ----------
  basculerMode() {
    if (this.catalogue.length === 0) return; // Monde 3 : pas de construction, tout passe par le panneau du Nexus
    this.etat = this.etat === 'CONSTRUCTION' ? 'NAVIGATION' : 'CONSTRUCTION';
  }

  selectionnerModele(index) {
    this.etat = 'CONSTRUCTION';
    if (!this.zones[index] && !this.zoneDebloquable(index)) return; // tourelle finale : tout le reste doit être acheté
    if (!this.zones[index] && !this.#acheterZone(index)) return; // zone verrouillée : on tente de l'acheter
    this.indexModele = index;
  }

  // Tourelle finale : tous les autres types doivent avoir leur zone ET tous leurs emplacements pris (hors améliorations)
  zoneDebloquable(index) {
    if (!this.catalogue[index].exigeTout) return true;
    return this.catalogue.every((_, i) => i === index || (this.zones[i] && this.estComplet(i)));
  }

  // Nouvelle zone (anneau) autour de la base : débloque un nouveau type de tourelle
  #acheterZone(index) {
    if (!this.depenser(this.catalogue[index].prixZone)) {
      Son.jouer('refus');
      return false;
    }
    this.zones[index] = true;
    Son.jouer('zone');
    const rayon = this.catalogue[index].rayonAnneau;
    const nbParticules = Qualite.particules(60);
    for (let i = 0; i < nbParticules; i++) {
      const a = (i / nbParticules) * Math.PI * 2;
      this.entites.push(new Particule(Math.cos(a) * rayon, Math.sin(a) * rayon, Math.cos(a) * 2, Math.sin(a) * 2, 40, this.catalogue[index].couleur));
    }
    return true;
  }

  // PAUSE <-> état précédent (NAVIGATION ou CONSTRUCTION)
  mettreEnPause() {
    if (!['NAVIGATION', 'CONSTRUCTION', 'PACTE'].includes(this.etat)) return;
    this.ui.selectionPause = 0;
    this.ui.confirmationPause = -1;
    if (this.etat === 'PACTE') this.#pauseSurPacte = true;
    else this.#etatAvantPause = this.etat;
    this.etat = 'PAUSE';
    Son.jouer('pause');
  }

  reprendre() {
    if (this.etat !== 'PAUSE') return;
    this.etat = this.#pauseSurPacte ? 'PACTE' : this.#etatAvantPause;
    this.#pauseSurPacte = false;
    Son.jouer('reprise');
  }

  // Menu pause : recommencer et quitter demandent un second clic de confirmation
  #activerBoutonPause(i) {
    const id = this.ui.boutonsPause[i].id;
    this.ui.selectionPause = i;
    if ((id === 'recommencer' || id === 'menu') && this.ui.confirmationPause !== i) {
      this.ui.confirmationPause = i;
      Son.jouer('clic');
      return;
    }
    this.ui.confirmationPause = -1;
    Son.jouer('clic');
    if (id === 'reprendre') this.reprendre();
    else if (id === 'recommencer') this.surRecommencer();
    else if (id === 'son') Son.basculerMuet();
    else if (id === 'volume') Son.cyclerVolume();
    else if (id === 'secousses') Effets.basculer();
    else if (id === 'qualite') Qualite.cycler();
    else if (id === 'rendu') Rendu3D.basculer();
    else if (id === 'menu') this.surQuitter();
  }

  // x1 -> x2 -> x3 -> x1
  changerVitesse() {
    this.vitesse = VITESSES[(VITESSES.indexOf(this.#vitesse) + 1) % VITESSES.length];
    Son.jouer('clic');
  }

  // Écran d'introduction : n'importe quelle touche (ou clic) lance la partie
  #fermerIntro() {
    this.etat = 'NAVIGATION';
    Son.jouer('clic');
  }

  appuyerTouche(touche) {
    if (this.etat === 'INTRO') {
      if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(touche)) this.#fermerIntro();
      return;
    }
    const minuscule = touche.toLowerCase();
    if (touche === '-' || touche === ')') this.zoomer(1 / PAS_ZOOM);
    else if (touche === '+' || touche === '=') this.zoomer(PAS_ZOOM);
    else if (touche === '0') {
      this.zoom = 1;
      Rendu3D.reinitialiserCamera();
    }
    if (touche === 'Tab') {
      Rendu3D.basculer(); // rendu 2D <-> 3D (E reste libre pour l'Overcharge du 3e type)
      return;
    }
    if (minuscule === 'p') {
      this.ui.confirmationPause = -1;
      if (this.etat === 'PAUSE') this.reprendre();
      else this.mettreEnPause();
      return;
    }
    if (this.etat === 'PAUSE') {
      const n = this.ui.boutonsPause.length;
      if (touche === 'ArrowDown') this.ui.selectionPause = (this.ui.selectionPause + 1) % n;
      else if (touche === 'ArrowUp') this.ui.selectionPause = (this.ui.selectionPause + n - 1) % n;
      if (touche === 'ArrowDown' || touche === 'ArrowUp') Son.jouer('survol');
      else if (touche === 'Enter' || touche === ' ') this.#activerBoutonPause(this.ui.selectionPause);
      if (touche === 'ArrowDown' || touche === 'ArrowUp') this.ui.confirmationPause = -1;
      return;
    }
    if (this.etat === 'PACTE') {
      if (['0', '1', '2', '3'].includes(touche)) this.run.choisir(Number(touche) - 1);
      return;
    }
    if (this.run && (this.etat === 'GAME_OVER' || this.etat === 'VICTOIRE')) {
      this.run.leguer(Number(touche) - 1);
      return;
    }
    if (this.etat === 'GAME_OVER' || this.etat === 'VICTOIRE' || this.etat === 'PAUSE') return;
    if (touche === ' ') {
      this.lancerVagueMaintenant();
      return;
    }
    if (minuscule === 'c' && this.#changerCiblage()) return; // sur une tourelle ; sinon C garde son rôle (onglet du Nexus)
    if (this.config.nexus) {
      const sansTourelles = this.catalogue.length === 0; // Monde 3 (Mode Infini : les chiffres servent aux tourelles)
      if (minuscule === this.config.toucheNexus) this.base.activerSurcharge();
      else if (minuscule === 'c') this.ui.ongletNexus = (this.ui.ongletNexus + 1) % BRANCHES.length;
      else if (minuscule === 'u' && (sansTourelles || this.etat === 'NAVIGATION')) this.#nexusToutAcheter();
      else if (sansTourelles && touche >= '1' && touche <= String(BRANCHES.length)) this.ui.ongletNexus = Number(touche) - 1;
    }
    const indexSurcharge = TOUCHES_SURCHARGE.indexOf(minuscule);
    if (indexSurcharge !== -1) this.surcharger(indexSurcharge);
    if (touche === 'Delete' || touche === 'Backspace') {
      const survole = this.#tireurSurvole();
      if (survole instanceof Tourelle) this.vendre(survole); // Suppr : vendre la tourelle sous la souris
    }
    if (minuscule === 'h') this.ui.afficherAide = !this.ui.afficherAide;
    if (minuscule === 'd') this.ui.afficherDebug = !this.ui.afficherDebug;
    if (minuscule === 'x') {
      for (let i = 0; i < this.catalogue.length; i++) this.surcharger(i); // X : toutes les Overcharge prêtes d'un coup
    }
    if (minuscule === 'b') this.basculerMode();
    else if (minuscule === 'v') this.changerVitesse();
    else if (this.ui.afficherDebug && minuscule === 'a') this.#argentInfini = !this.#argentInfini; // A, K, T, N : triches, seulement si le panneau debug (D) est affiché
    else if (this.ui.afficherDebug && minuscule === 'k') this.#tueurInstantane = !this.#tueurInstantane;
    else if (this.ui.afficherDebug && minuscule === 't') this.#tuerVagueActuelle();
    else if (this.ui.afficherDebug && minuscule === 'n') {
      this.#tuerVagueActuelle(); // test : saute à la vague finale
      this.vagues.preparerVagueFinale();
    }
    else if (this.etat === 'CONSTRUCTION' && minuscule === 'u') this.#toutAmeliorer(null); // U : tout améliorer
    else if (this.etat === 'CONSTRUCTION' && minuscule === 'y') this.#toutAmeliorer(this.indexModele); // Y : seulement le type choisi
    else if (this.etat === 'CONSTRUCTION' && minuscule === 'f') this.#toutPoser(); // F : remplir les emplacements libres du type choisi
    const numero = Number(touche);
    if (numero >= 1 && numero <= this.catalogue.length) this.selectionnerModele(numero - 1);
  }

  cliquer() {
    if (this.etat === 'INTRO') {
      this.#fermerIntro();
      return;
    }
    if (this.run && ['PACTE', 'GAME_OVER', 'VICTOIRE'].includes(this.etat)) {
      this.run.cliquer();
      return;
    }
    if (this.etat === 'GAME_OVER' || this.etat === 'VICTOIRE') return;
    if (this.etat === 'PAUSE') {
      const i = this.ui.pauseSurvole();
      if (i !== -1) this.#activerBoutonPause(i); // clic hors des boutons : rien
      return;
    }
    if (this.ui.boutonPauseSurvole()) {
      this.mettreEnPause();
      return;
    }
    if (this.ui.compteAReboursSurvole()) {
      this.lancerVagueMaintenant();
      return;
    }
    const nexus = this.ui.nexusSurvole();
    if (nexus !== null) {
      if (nexus.type === 'onglet') {
        this.ui.ongletNexus = nexus.index;
        Son.jouer('clic');
      } else if (nexus.type === 'amelioration') this.acheterNexus(nexus.id);
      else if (nexus.type === 'surcharge') this.base.activerSurcharge();
      return;
    }
    const surcharge = this.ui.surchargeSurvolee(this.catalogue.length);
    if (surcharge !== -1) {
      this.surcharger(surcharge);
      return;
    }
    const carte = this.etat === 'CONSTRUCTION' ? this.ui.carteSurvolee(this.catalogue.length) : -1;
    if (carte !== -1) {
      this.selectionnerModele(carte);
      return;
    }
    if (this.ui.boutonQualiteSurvole()) {
      Qualite.cycler();
      Son.jouer('clic');
      return;
    }
    if (this.ui.boutonSonSurvole()) {
      Son.basculerMuet();
      return;
    }
    const bouton = this.ui.zoomSurvole();
    if (bouton !== null) Son.jouer('clic');
    if (bouton === 'moins') this.zoomer(1 / PAS_ZOOM);
    else if (bouton === 'plus') this.zoomer(PAS_ZOOM);
    else if (bouton === 'reset') this.zoom = 1;
    if (bouton !== null) return;
    const vitesse = this.ui.vitesseSurvolee();
    if (vitesse !== 0) {
      this.vitesse = vitesse;
      Son.jouer('clic');
      return;
    }
    if (this.ui.boutonModeSurvole()) {
      this.basculerMode();
      Son.jouer('clic');
      return;
    }
    if (this.etat !== 'CONSTRUCTION') return;
    const survole = this.#tireurSurvole();
    if (survole instanceof Tourelle) this.#ameliorer(survole);
    else if (survole === this.base) this.#ameliorerBase();
    else if (survole === null) this.#poserTourelle();
  }

  // Monde 3 : achète le niveau suivant d'une amélioration du Nexus (renvoie true si l'achat a eu lieu)
  acheterNexus(id) {
    if (!this.config.nexus || !this.base.peutAcheter(id)) {
      Son.jouer('refus');
      return false;
    }
    if (!this.depenser(this.base.prix(id))) {
      Son.jouer('refus');
      return false;
    }
    this.base.acheter(id);
    Son.jouer('nexusAchat');
    const nb = Qualite.particules(16);
    const couleur = BRANCHES[PAR_ID[id].branche].couleur;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2;
      this.entites.push(new Particule(this.base.x + Math.cos(a) * 40, this.base.y + Math.sin(a) * 40, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 28, couleur));
    }
    return true;
  }

  // Monde 3 (touche U) : achète les améliorations disponibles, la moins chère d'abord, tant que l'argent suffit
  #nexusToutAcheter() {
    for (let securite = 0; securite < 200; securite++) {
      let choix = null;
      let prix = Infinity;
      for (const a of AMELIORATIONS) {
        if (!this.base.peutAcheter(a.id) || this.base.prix(a.id) >= prix) continue;
        prix = this.base.prix(a.id);
        choix = a.id;
      }
      if (choix === null || !this.acheterNexus(choix)) return;
    }
  }

  // Secondes restantes avant la vague si on peut la lancer tout de suite, 0 sinon
  get secondesSautables() {
    if (this.etat !== 'NAVIGATION' && this.etat !== 'CONSTRUCTION') return 0;
    if (this.ennemisRestants > 0 || !this.vagues.peutAnticiper) return 0;
    return this.vagues.secondesAvantVague;
  }

  // Espace (ou clic sur le compte à rebours) : lance la vague sans attendre, contre une petite prime
  lancerVagueMaintenant() {
    const secondes = this.secondesSautables;
    if (secondes === 0) return;
    this.vagues.anticiper();
    const prime = this.vagues.numero > 0 ? secondes * PRIME_PAR_SECONDE : 0; // pas de prime pour la préparation
    if (prime === 0) return;
    this.gagner(prime);
    this.entites.push(new Particule(this.base.x, this.base.y - 90, 0, -0.5, 60, [150, 230, 170], 'En avance +' + prime + ' $'));
  }

  // C au survol d'une tourelle : change la priorité de tir de tout son type
  #changerCiblage() {
    const survole = this.#tireurSurvole();
    if (!(survole instanceof Tourelle) || !survole.viseUneCible) return false;
    this.ciblages[survole.indexType] = (this.ciblages[survole.indexType] + 1) % CIBLAGES.length;
    Son.jouer('clic');
    return true;
  }

  // Overcharge : possible seulement quand TOUS les emplacements du type sont occupés
  surcharger(indexType) {
    if (indexType >= this.catalogue.length || !this.estComplet(indexType)) return;
    if (this.surcharges[indexType].prete) Son.jouer('surcharge');
    this.surcharges[indexType].activer();
  }

  #ameliorer(tourelle) {
    if (tourelle.estAuMax) {
      this.#promouvoir(tourelle);
      return;
    }
    if (!this.depenser(tourelle.prixAmelioration)) {
      Son.jouer('refus');
      return;
    }
    tourelle.ameliorer();
    Son.jouer('ameliorer');
  }

  // Tourelle au max : si tout son type est au max, on peut en choisir UNE pour la passer élite (niveau 6)
  #promouvoir(tourelle) {
    if (!tourelle.peutEtrePromue || !this.eliteDisponible(tourelle.indexType)) return;
    if (!this.depenser(tourelle.prixElite)) {
      Son.jouer('refus');
      return;
    }
    Son.jouer('elite');
    tourelle.promouvoir();
    this.elites[tourelle.indexType] = true;
  }

  #ameliorerBase() {
    if (this.base.estAuMax) return;
    if (!this.depenser(this.base.prixAmelioration)) {
      Son.jouer('refus');
      return;
    }
    this.base.ameliorer();
    Son.jouer('ameliorer');
  }

  // La tourelle choisie se pose sur un emplacement libre de SON anneau
  #poserTourelle() {
    const emplacement = this.#emplacementSurvole();
    if (emplacement === null) return;
    const prix = this.prixTourelle(this.indexModele);
    if (!this.depenser(prix)) {
      Son.jouer('refus');
      return;
    }
    this.#creerTourelle(emplacement, prix);
  }

  #creerTourelle(emplacement, prix) {
    const TypeTourelle = this.modele.constructor; // même classe que le modèle choisi
    const tourelle = new TypeTourelle(emplacement.x, emplacement.y);
    this.#appliquerReglages(tourelle);
    tourelle.investi = prix; // sert à la revente
    tourelle.emplacement = emplacement;
    tourelle.angle = Math.atan2(emplacement.y - this.base.y, emplacement.x - this.base.x); // pointe vers l'extérieur
    tourelle.indexType = this.indexModele; // sert à retrouver l'Overcharge de son type
    this.entites.push(tourelle);
    emplacement.occuper();
    Son.jouer('poser');
  }

  // Réglages d'un monde pour un type de tourelle (config.reglages[nom] = propriétés à écraser)
  #appliquerReglages(tourelle) {
    this.run?.preparer(tourelle);
    const reglages = this.config.reglages?.[tourelle.nom];
    if (reglages) Object.assign(tourelle, reglages);
  }

  // Revente (clic droit ou Suppr sur une tourelle en mode construction) : rend 70 % de l'argent investi
  vendre(tourelle) {
    if (!this.config.vente || this.etat !== 'CONSTRUCTION') return;
    if (!(tourelle instanceof Tourelle) || tourelle.estMort) return;
    const gain = tourelle.valeurRevente;
    this.gagner(gain);
    if (tourelle.estElite) this.elites[tourelle.indexType] = false; // une autre pourra devenir élite
    tourelle.emplacement?.liberer();
    tourelle.detruire();
    this.entites.push(new Particule(tourelle.x, tourelle.y - tourelle.rayon, 0, -0.8, 45, [255, 215, 80], '+' + gain));
    Son.jouer('vendre');
  }

  cliquerDroit() {
    if (this.etat !== 'CONSTRUCTION') return;
    const survole = this.#tireurSurvole();
    if (survole instanceof Tourelle) this.vendre(survole);
  }

  // Achats groupés : améliore toujours la moins chère d'abord (les niveaux restent équilibrés) tant que l'argent suffit.
  // indexType = null : toutes les tourelles + la base ; sinon seulement les tourelles de ce type.
  #toutAmeliorer(indexType) {
    for (let securite = 0; securite < 500; securite++) {
      let choix = null;
      let prix = Infinity;
      for (const e of this.entites) {
        if (!(e instanceof Tourelle) || e.estAuMax || e.estMort) continue;
        if (indexType !== null && e.indexType !== indexType) continue;
        if (e.prixAmelioration < prix) {
          prix = e.prixAmelioration;
          choix = e;
        }
      }
      if (indexType === null && !this.base.estAuMax && this.base.prixAmelioration < prix) {
        prix = this.base.prixAmelioration;
        choix = this.base;
      }
      if (choix === null || !this.depenser(prix)) return;
      choix.ameliorer();
      Son.jouer('ameliorer');
    }
  }

  // Pose une tourelle du type choisi sur chaque emplacement libre de son anneau, tant que l'argent suffit
  #toutPoser() {
    for (const emplacement of this.emplacements) {
      if ((!this.config.placementLibre && emplacement.indexType !== this.indexModele) || emplacement.occupe) continue;
      const prix = this.prixTourelle(this.indexModele);
      if (this.estPlein(this.indexModele) || !this.depenser(prix)) return;
      this.#creerTourelle(emplacement, prix);
    }
  }

  // La base ou la tourelle sous la souris (null si aucune)
  #tireurSurvole() {
    for (const entite of this.entites) {
      if (entite instanceof Tireur && !entite.estMort && entite.estSurvole(this.sourisX, this.sourisY)) return entite;
    }
    return null;
  }

  // L'emplacement libre du type choisi sous la souris (null si aucun)
  #emplacementSurvole() {
    const libre = this.config.placementLibre;
    if (libre && this.estPlein(this.indexModele)) return null;
    for (const emplacement of this.emplacements) {
      if ((!libre && emplacement.indexType !== this.indexModele) || emplacement.occupe) continue;
      if (emplacement.estSurvole(this.sourisX, this.sourisY)) return emplacement;
    }
    return null;
  }

  // Test (touche T) : tue les ennemis présents ET ceux de la vague qui n'étaient pas encore apparus
  #tuerVagueActuelle() {
    for (const entite of this.entites) {
      if (entite instanceof Ennemi) entite.detruire();
    }
    this.vagues.abandonnerVague();
  }

  // ---------- Mise à jour ----------
  // À x2 / x3, on simule plusieurs fois la même frame (le gameplay reste identique, juste plus rapide)
  mettreAJour() {
    const debut = performance.now();
    for (let i = 0; i < this.#vitesse; i++) {
      this.#etape();
      if (performance.now() - debut > BUDGET_MS) break;
    }
  }

  #etape() {
    if (this.etat === 'INTRO' || this.etat === 'GAME_OVER' || this.etat === 'VICTOIRE' || this.etat === 'PAUSE' || this.etat === 'PACTE') return;
    this.#sonVague();
    this.#alerteBasePv();
    this.#faireApparaitre();
    for (const surcharge of this.surcharges) surcharge.mettreAJour();
    for (const entite of this.entites) {
      if (entite instanceof Tourelle) {
        entite.surcharge = this.surcharges[entite.indexType].active;
        entite.ciblage = this.ciblages[entite.indexType];
      }
      // Test (touche K) : chaque projectile tue sa cible en un coup, même ceux tirés pendant cette boucle
      if (this.#tueurInstantane && entite instanceof Projectile) entite.degats = Infinity;
      entite.mettreAJour(this.entites); // boucle polymorphe
    }
    this.#collisionsAvecBase();
    this.#nettoyer();
    this.#bonusFinDeVague();
    if (this.base.estMort) {
      this.etat = 'GAME_OVER';
      Son.jouer('gameOver');
      this.#enregistrerRecord();
      this.run?.defaite(this.#tueur);
    } else if (this.vagues.estVagueFinale && this.ennemisRestants === 0) {
      this.etat = 'VICTOIRE'; // dernière vague vidée : le monde est terminé
      Progression.victoireMonde(this.monde); // sauvegarde ; finir l'Histoire débloque les autres modes
      Son.jouer('victoire');
      this.#enregistrerRecord();
      this.run?.terminer();
    }
  }

  // Bip régulier quand la base est presque détruite (moins de 30 % de vie)
  #alerteBasePv() {
    const part = this.base.pv / this.base.pvMax;
    if (part <= 0 || part >= 0.3) {
      this.#delaiAlerte = 0;
      return;
    }
    if (--this.#delaiAlerte > 0) return;
    this.#delaiAlerte = 90;
    Son.jouer('alerte');
  }

  // Fanfare au début de chaque vague (grave et menaçante pour un boss)
  #sonVague() {
    const numero = this.vagues.numero;
    if (numero === this.#vagueAnnoncee) return;
    this.#vagueAnnoncee = numero;
    if (numero > 0) Son.jouer(this.vagues.estVagueBoss ? 'vagueBoss' : 'vague');
  }

  // Les vagues décident QUOI faire apparaître ; ici on décide OÙ (hors de l'écran, autour de la base)
  #faireApparaitre() {
    if (this.run) this.vagues.multNombre = this.run.mods.nombre;
    const TypeEnnemi = this.vagues.prochainEnnemi(this.ennemisSurTerrain);
    if (TypeEnnemi === null) return;

    const angle = random(Math.PI * 2);
    const distance = Math.hypot(width, height) / (2 * this.echelleBase) + 40; // hors de l'écran au zoom 1
    const ennemi = new TypeEnnemi(
      this.base.x + Math.cos(angle) * distance,
      this.base.y + Math.sin(angle) * distance,
      this.base.x,
      this.base.y,
      this.vagues.facteurVie * (this.run?.mods.vie ?? 1),
      this.vagues.numero
    );
    const mutateur = this.vagues.modificateur; // Mode Infini : la vague peut être modifiée
    if (mutateur !== null) {
      if (mutateur.vitesse) {
        ennemi.vx *= mutateur.vitesse;
        ennemi.vy *= mutateur.vitesse;
      }
      if (mutateur.armure) ennemi.armure += mutateur.armure;
      if (mutateur.argent) ennemi.recompense = Math.round(ennemi.recompense * mutateur.argent);
    }
    if (this.run) {
      ennemi.vx *= this.run.mods.vitesse;
      ennemi.vy *= this.run.mods.vitesse;
      ennemi.armure += this.run.mods.armure;
    }
    this.entites.push(ennemi);
    // La Némésis accompagne le premier ennemi de la vague 7, du côté opposé
    if (this.run && this.vagues.numero === VAGUE_NEMESIS && !this.#nemesisLancee) {
      this.#nemesisLancee = true;
      const geant = this.run.invoquerNemesis(this.base.x - Math.cos(angle) * distance * 0.75, this.base.y - Math.sin(angle) * distance * 0.75);
      if (geant !== null) {
        this.entites.push(geant);
        Son.jouer('vagueBoss');
      }
    }
  }

  // Un ennemi au contact reste collé à la base et la frappe toutes les secondes jusqu'à sa mort
  #collisionsAvecBase() {
    for (const entite of this.entites) {
      if (!(entite instanceof Ennemi) || entite.estMort) continue;
      if (dist(entite.x, entite.y, this.base.x, this.base.y) < this.base.rayon + entite.rayon) {
        const vivante = !this.base.estMort;
        entite.attaquer(this.base);
        if (vivante && this.base.estMort) this.#tueur = entite;
      }
    }
  }

  // Nettoyage mémoire : on parcourt à l'envers pour splice() en sécurité
  #nettoyer() {
    for (let i = this.entites.length - 1; i >= 0; i--) {
      const entite = this.entites[i];
      if (!entite.estMort) continue;
      if (entite instanceof Ennemi) {
        const gain = Math.round(entite.recompense * (this.base.multRecompense ?? 1) * (this.run?.mods.gain ?? 1));
        if (this.run?.nemesisVaincue(entite)) this.#nemesisAbattue = true; // Monde 3 : Recycleur
        this.gagner(gain);
        this.#effetsMort(entite, gain);
      }
      this.entites.splice(i, 1);
    }
  }

  // Vague terminée (plus aucun ennemi) : petit bonus d'argent, une seule fois par vague
  #bonusFinDeVague() {
    const numero = this.vagues.numero;
    if (numero === 0 || numero === this.vagueBonus || this.ennemisRestants > 0) return;
    this.vagueBonus = numero;
    const bonus = 15 + 3 * numero + (this.base.bonusVague ?? 0) + (this.base.interets?.(this.argent) ?? 0) // Monde 3 : Prime + Intérêts
      + (this.run ? Math.min(150, Math.floor(this.argent * this.run.mods.interets)) : 0);
    this.gagner(bonus);
    Son.jouer('vagueFinie');
    this.entites.push(new Particule(this.base.x, this.base.y - 70, 0, -0.5, 80, [255, 215, 80], 'Vague finie +' + bonus + ' $'));
    // Roguelike : un serment après chaque vague (gratuit si la Némésis vient de tomber)
    if (this.run && !this.base.estMort && numero < this.vagues.derniere) {
      this.#etatAvantPause = this.etat;
      this.run.ouvrir(this.#nemesisAbattue);
      this.#nemesisAbattue = false;
    }
  }

  // Étincelles + « +N $ » à l'endroit où l'ennemi est mort
  #effetsMort(ennemi, gain = ennemi.recompense) {
    Son.jouer(ennemi.rayon >= 30 ? 'mortBoss' : 'mort');
    if (ennemi.rayon >= 30) Effets.secouer(9); // la mort d'un boss fait trembler l'écran
    const nombre = Qualite.particules(5 + Math.round(ennemi.rayon / 3));
    for (let i = 0; i < nombre; i++) {
      const angle = Math.random() * Math.PI * 2;
      const vitesse = 1 + Math.random() * 2.5;
      this.entites.push(
        new Particule(ennemi.x, ennemi.y, Math.cos(angle) * vitesse, Math.sin(angle) * vitesse, 20 + Math.random() * 15, [255, 190, 90])
      );
    }
    if (gain > 0) {
      this.entites.push(new Particule(ennemi.x, ennemi.y - ennemi.rayon, 0, -0.8, 45, [255, 215, 80], '+' + gain));
    }
  }

  #enregistrerRecord() {
    this.nouveauRecord = this.vagues.numero > this.record;
    if (!this.nouveauRecord) return;
    this.record = this.vagues.numero;
    try {
      localStorage.setItem(cleRecord(this.monde), String(this.record));
    } catch {}
  }

  // ---------- Affichage ----------
  afficher() {
    Effets.avancer();
    if (Rendu3D.actif) {
      this.#afficher3D();
      return;
    }
    background(...this.config.fond); // couleur du monde

    push();
    const secousse = Effets.decalage;
    translate(width / 2 + secousse.x, height / 2 + secousse.y);
    scale(this.echelle);
    this.decor.afficher(this.echelle, this.#zoom); // décor sous tout le reste
    const survole = this.#tireurSurvole();
    if (this.etat === 'CONSTRUCTION') this.#afficherAidesConstruction(survole);
    else if (this.etat === 'NAVIGATION' && survole !== null) survole.afficherPortee();
    for (const entite of this.entites) {
      entite.afficher(); // boucle polymorphe
    }
    this.run?.afficherNom();
    if (this.etat === 'CONSTRUCTION') this.#afficherPrixAmelioration(survole);
    if (survole instanceof Tourelle && survole.viseUneCible) {
      noStroke();
      fill(255);
      textSize(9);
      textAlign(CENTER, CENTER);
      text(this.#texteCiblage(survole), survole.x, survole.y + survole.rayon + 28);
    }
    pop();

    this.ui.afficher(this);
  }

  // ---------- Affichage 3D ----------
  // La scène est dessinée par Rendu3D (Three.js) puis recopiée ici ; l'interface et les textes restent en 2D par-dessus.
  #afficher3D() {
    const survole = this.#tireurSurvole();
    const vise = this.etat === 'CONSTRUCTION' ? this.#emplacementSurvole() : null;
    const image = Rendu3D.rendre(this, this.#aides3D(survole, vise));
    if (image === null) {
      background(...this.config.fond);
    } else {
      drawingContext.drawImage(image, 0, 0, width, height);
      this.#textes3D(survole, vise);
      if (survole instanceof Tourelle && survole.viseUneCible) {
        const p = Rendu3D.projeter(survole.x, survole.y, 0);
        if (p.devant) {
          noStroke();
          fill(255);
          textSize(9);
          textAlign(CENTER, CENTER);
          text(this.#texteCiblage(survole), p.x, p.y + 30);
        }
      }
    }
    this.ui.afficher(this);
  }

  #texteCiblage(tourelle) {
    return 'Vise : ' + CIBLAGES[this.ciblages[tourelle.indexType]] + '  [C]';
  }

  // Mêmes aides que #afficherAidesConstruction, mais sous forme de données pour Rendu3D
  #aides3D(survole, vise) {
    const aides = { anneaux: [], emplacements: [], portees: [], fantome: null };
    if (this.etat === 'NAVIGATION' && survole !== null) aides.portees.push({ x: survole.x, y: survole.y, r: survole.portee });
    if (this.etat !== 'CONSTRUCTION') return aides;
    const bx = this.base.x;
    const by = this.base.y;
    if (this.config.placementLibre) {
      for (const [rayon] of this.config.anneaux) aides.anneaux.push({ x: bx, y: by, r: rayon, couleur: [255, 255, 255] });
    } else {
      this.catalogue.forEach((modele, i) => aides.anneaux.push({ x: bx, y: by, r: modele.rayonAnneau, couleur: this.zones[i] ? [255, 255, 255] : modele.couleur, pointille: !this.zones[i] }));
    }
    if (survole !== null) aides.portees.push({ x: survole.x, y: survole.y, r: survole.portee });
    for (const emplacement of this.emplacements) {
      if (emplacement.occupe) continue;
      const type = emplacement.indexType === -1 ? this.indexModele : emplacement.indexType;
      if (!this.zones[type]) continue;
      aides.emplacements.push({ x: emplacement.x, y: emplacement.y, couleur: this.catalogue[type].couleur, actif: emplacement.indexType === -1 || type === this.indexModele, survole: emplacement === vise });
    }
    if (vise !== null && survole === null) {
      this.modele.x = vise.x;
      this.modele.y = vise.y;
      this.modele.angle = Math.atan2(vise.y - by, vise.x - bx);
      aides.portees.push({ x: vise.x, y: vise.y, r: this.modele.portee });
      aides.fantome = { modele: this.modele, x: vise.x, y: vise.y, angle: this.modele.angle };
    }
    return aides;
  }

  // Textes du monde (prix, zones, « +N $ ») placés à l'écran grâce à la projection de la caméra
  #textes3D(survole, vise) {
    noStroke();
    textAlign(CENTER, CENTER);
    for (const t of Rendu3D.textes) {
      const p = Rendu3D.projeter(t.x, t.y, t.z);
      if (!p.devant) continue;
      fill(...t.couleur, 255 * t.vie);
      textSize(11);
      text(t.texte, p.x, p.y);
    }
    if (this.etat !== 'CONSTRUCTION') return;
    if (!this.config.placementLibre) {
      this.catalogue.forEach((modele, i) => {
        if (this.zones[i]) return;
        const p = Rendu3D.projeter(this.base.x, this.base.y - modele.rayonAnneau, 0);
        if (!p.devant) return;
        fill(...modele.couleur);
        textSize(9);
        text(this.zoneDebloquable(i) ? 'Zone ' + modele.nom + ' : ' + modele.prixZone + ' $ (carte)' : 'Zone ' + modele.nom + ' : achetez tout le reste d\'abord', p.x, p.y - 12);
      });
    }
    if (vise !== null && survole === null) {
      const p = Rendu3D.projeter(vise.x, vise.y, 34);
      if (p.devant) {
        fill(this.#couleurPrix(this.prixTourelle(this.indexModele)));
        textSize(10);
        text(this.prixTourelle(this.indexModele) + ' $', p.x, p.y);
      }
    }
    if (survole !== null) {
      // les textes d'amélioration/revente sont écrits en coordonnées du monde : on les translate sur le point projeté
      const p = Rendu3D.projeter(survole.x, survole.y, 0);
      push();
      translate(p.x, p.y);
      scale(Math.max(0.8, Math.min(1.6, this.echelle)));
      translate(-survole.x, -survole.y);
      this.#afficherPrixAmelioration(survole);
      pop();
    }
  }

  #afficherAidesConstruction(survole) {
    // Anneaux guides : un par type de tourelle
    noFill();
    stroke(255, 255, 255, 22);
    strokeWeight(1);
    if (this.config.placementLibre) {
      for (const [rayon] of this.config.anneaux) circle(this.base.x, this.base.y, rayon * 2);
    }
    (this.config.placementLibre ? [] : this.catalogue).forEach((modele, i) => {
      if (this.zones[i]) {
        circle(this.base.x, this.base.y, modele.rayonAnneau * 2);
        return;
      }
      push(); // zone verrouillée : anneau pointillé + prix
      stroke(...modele.couleur, 90);
      drawingContext.setLineDash([6, 8]);
      circle(this.base.x, this.base.y, modele.rayonAnneau * 2);
      pop();
      noStroke();
      fill(...modele.couleur);
      textSize(9);
      textAlign(CENTER, CENTER);
      text(this.zoneDebloquable(i) ? 'Zone ' + modele.nom + ' : ' + modele.prixZone + ' $ (carte)' : 'Zone ' + modele.nom + ' : achetez tout le reste d\'abord', this.base.x, this.base.y - modele.rayonAnneau - 12);
      noFill();
      stroke(255, 255, 255, 22);
    });

    // Avec une trentaine de tourelles, seule la portée de celle qu'on survole est affichée
    if (survole !== null) survole.afficherPortee();

    // Emplacements libres (ceux du type choisi sont mis en valeur)
    const emplacementVise = this.#emplacementSurvole();
    for (const emplacement of this.emplacements) {
      const type = emplacement.indexType === -1 ? this.indexModele : emplacement.indexType;
      if (!this.zones[type]) continue;
      emplacement.afficher(this.catalogue[type].couleur, emplacement.indexType === -1 || type === this.indexModele, emplacement === emplacementVise);
    }

    // Tourelle fantôme + prix sur l'emplacement emplacementVise
    if (emplacementVise === null || survole !== null) return;
    const prix = this.prixTourelle(this.indexModele);
    this.modele.x = emplacementVise.x;
    this.modele.y = emplacementVise.y;
    this.modele.angle = Math.atan2(emplacementVise.y - this.base.y, emplacementVise.x - this.base.x);
    this.modele.afficherPortee();
    this.modele.afficher();
    noStroke();
    fill(this.argent >= prix || this.argentInfini ? color(120, 230, 150) : color(240, 100, 100));
    textSize(10);
    textAlign(CENTER, CENTER);
    text(prix + ' $', emplacementVise.x, emplacementVise.y - 34);
  }

  // Couleur d'un prix : vert si on peut payer, rouge sinon
  #couleurPrix(prix) {
    return this.argent >= prix || this.argentInfini ? color(120, 230, 150) : color(240, 100, 100);
  }

  // Survol en construction : prix de l'amélioration (tourelle ou base)
  #afficherPrixAmelioration(survole) {
    noStroke();
    textSize(9);
    textAlign(CENTER, CENTER);
    if (survole === this.base) {
      const y = survole.y + survole.rayon + 28; // sous la base (la barre de vie est au-dessus)
      if (survole.estAuMax) {
        fill(255, 215, 80);
        text('Base niveau MAX', survole.x, y);
        return;
      }
      fill(this.#couleurPrix(survole.prixAmelioration));
      text('Améliorer la base : ' + survole.prixAmelioration + ' $', survole.x, y);
      fill(255, 215, 80);
      text(survole.descriptionAmelioration, survole.x, y + 14);
      return;
    }
    if (!(survole instanceof Tourelle)) return;
    const y = survole.y - 34;
    if (survole.estElite) {
      fill(255, 215, 80);
      text('ELITE niv. ' + survole.niveau, survole.x, y - 14);
      text(survole.capacite, survole.x, y);
    } else if (survole.estAuMax) {
      if (this.eliteDisponible(survole.indexType)) {
        fill(this.#couleurPrix(survole.prixElite));
        text('Passer ELITE : ' + survole.prixElite + ' $', survole.x, y - 14);
        fill(255, 215, 80);
        text(survole.capacite, survole.x, y);
      } else {
        fill(255, 215, 80);
        text('Niveau MAX', survole.x, y);
      }
    } else {
      fill(this.#couleurPrix(survole.prixAmelioration));
      text('Améliorer : ' + survole.prixAmelioration + ' $  (niv. ' + survole.niveau + '/' + survole.niveauMax + ')', survole.x, y);
    }
    if (this.config.vente) {
      fill(255, 150, 140);
      text('Clic droit : vendre +' + survole.valeurRevente + ' $', survole.x, survole.y + survole.rayon + 26);
    }
  }
}
