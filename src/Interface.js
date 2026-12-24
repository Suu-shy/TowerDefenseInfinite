import Son from './Son.js';
import Qualite from './Qualite.js';
import Rendu3D from './Rendu3D.js';
import Effets from './Effets.js';
import { panneau, bouton, titre, medaillon, jauge, iconePiece, iconeCoeur, iconeCrane } from './Art.js';
import { BRANCHES, PAR_BRANCHE } from './AmeliorationsNexus.js';
export const VITESSES = [1, 2, 3, 5, 10, 50]; // vitesses proposées (boutons + touche V)
const OR = [255, 205, 90];
const MARGE = 16;
const ECART = 8;

// Interface en coordonnées ÉCRAN : HUD, vague, boutons (mode, vitesse, pause), cartes de tourelles, écrans de pause et de fin.
const AIDE_TOUCHES = [
  ['1-5', 'Choisir la tourelle'], // « 1-5 » et « Q W E R Z » sont adaptés au nombre de tourelles du monde
  ['B', 'Mode construction'],
  ['U', 'Tout améliorer'],
  ['Y', 'Améliorer le type choisi'],
  ['F', 'Remplir le type choisi'],
  ['Q W E R Z', 'Overcharge par type'],
  ['X', 'Toutes les Overcharge'],
  ['Espace', 'Lancer la vague'],
  ['C (survol)', 'Priorité de tir'],
  ['V', 'Changer la vitesse'],
  ['Tab', 'Rendu 2D / 3D'],
  ['P', 'Pause'],
  ['+ - 0', 'Zoom'],
  ['M', 'Son activé / coupé'],
  ['G', 'Qualité graphique'],
  ['H', 'Masquer / afficher l\'aide'],
  ['D', 'Panneau debug / admin'],
];

export default class Interface {
  afficherAide = true; // touche H
  ongletNexus = 0; // Monde 3 : branche affichée dans le panneau du Nexus (touches 1-4)
  modeNexus = false; // la base est un Nexus : panneau d'améliorations (Monde 3 et Mode Infini)
  sansConstruction = false; // Monde 3 : ni cartes de tourelles ni mode construction
  panneauNexusGauche = false; // Mode Infini : panneau du Nexus à gauche (les cartes occupent le bas)
  nbCartes = 5; // nombre de types de tourelles : les cartes se rétrécissent si l'écran est étroit
  selectionPause = 0; // bouton du menu pause surligné (clavier / survol)
  #vagueVue = 0; // dernière vague pour laquelle une bannière a été lancée
  #banniere = null;
  confirmationPause = -1; // bouton destructif en attente d'un second clic (-1 : aucun)
  afficherDebug = false; // touche D : panneau debug / admin (séparé de l'aide) ; masqué par défaut, et ses touches de triche aussi
  // Taille de l'interface : suit la fenêtre, avec des bornes pour rester lisible
  get echelle() {
    return Math.min(1.5, Math.max(0.75, Math.min(width, height) / 900));
  }

  // ---------- Géométrie ----------
  get largeurCarte() {
    const ecarts = (this.nbCartes - 1) * ECART * this.echelle;
    return Math.min(170 * this.echelle, (width - 2 * MARGE * this.echelle - ecarts) / this.nbCartes);
  }

  get hauteurCarte() {
    return 66 * this.echelle;
  }

  get positionCarteY() {
    return height - this.hauteurCarte - MARGE * this.echelle;
  }

  positionCarteX(i, total) {
    const ecart = ECART * this.echelle;
    const largeurTotale = total * this.largeurCarte + (total - 1) * ecart;
    return width / 2 - largeurTotale / 2 + i * (this.largeurCarte + ecart);
  }

  // Bouton de mode : en bas à gauche
  get largeurBoutonMode() {
    return 250 * this.echelle;
  }

  get hauteurBoutonMode() {
    return 40 * this.echelle;
  }

  get boutonADroite() {
    return this.panneauNexusGauche || this.nbCartes > 5;
  }

  get positionBoutonModeX() {
    if (this.boutonADroite) return width - MARGE * this.echelle - this.largeurBoutonMode;
    return MARGE * this.echelle;
  }

  get positionBoutonModeY() {
    if (this.boutonADroite) return this.positionSurchargeY - this.hauteurBoutonMode - ECART * this.echelle;
    return height - this.hauteurBoutonMode - MARGE * this.echelle;
  }

  // Quatre petits boutons en haut à droite : x1, x2, x3 puis pause
  get largeurPetitBouton() {
    return 44 * this.echelle;
  }

  get hauteurPetitBouton() {
    return 36 * this.echelle;
  }

  positionPetitBoutonX(i) {
    const pas = this.largeurPetitBouton + ECART * this.echelle;
    return width - MARGE * this.echelle - this.largeurPetitBouton - (VITESSES.length - i) * pas;
  }

  get positionPetitBoutonY() {
    return MARGE * this.echelle;
  }

  // Bandeau Overcharge : un bouton par type, juste au-dessus des cartes
  get hauteurBoutonSurcharge() {
    return 26 * this.echelle;
  }

  get positionSurchargeY() {
    return this.positionCarteY - this.hauteurBoutonSurcharge - ECART * this.echelle;
  }

  // ---------- Souris ----------
  #sourisDans(x, y, largeur, hauteur) {
    return mouseX >= x && mouseX <= x + largeur && mouseY >= y && mouseY <= y + hauteur;
  }

  #petitBoutonSurvole(i) {
    return this.#sourisDans(this.positionPetitBoutonX(i), this.positionPetitBoutonY, this.largeurPetitBouton, this.hauteurPetitBouton);
  }

  // Index de la carte sous la souris (-1 si aucune)
  carteSurvolee(total) {
    for (let i = 0; i < total; i++) {
      if (this.#sourisDans(this.positionCarteX(i, total), this.positionCarteY, this.largeurCarte, this.hauteurCarte)) {
        return i;
      }
    }
    return -1;
  }

  // Vitesse (1, 2 ou 3) du bouton sous la souris, 0 si aucun
  vitesseSurvolee() {
    for (let i = 0; i < VITESSES.length; i++) {
      if (this.#petitBoutonSurvole(i)) return VITESSES[i];
    }
    return 0;
  }

  // Index du bouton Overcharge sous la souris (-1 si aucun)
  surchargeSurvolee(total) {
    for (let i = 0; i < total; i++) {
      if (this.#sourisDans(this.positionCarteX(i, total), this.positionSurchargeY, this.largeurCarte, this.hauteurBoutonSurcharge)) {
        return i;
      }
    }
    return -1;
  }

  boutonPauseSurvole() {
    return this.#petitBoutonSurvole(VITESSES.length);
  }

  // Deuxième rangée sous les vitesses : dézoom, zoom, zoom 1:1 (aux trois dernières colonnes)
  get positionZoomY() {
    return this.positionPetitBoutonY + this.hauteurPetitBouton + ECART * this.echelle;
  }

  zoomSurvole() {
    const noms = ['moins', 'plus', 'reset'];
    for (let k = 0; k < 3; k++) {
      const x = this.positionPetitBoutonX(VITESSES.length - 2 + k);
      if (this.#sourisDans(x, this.positionZoomY, this.largeurPetitBouton, this.hauteurPetitBouton)) return noms[k];
    }
    return null;
  }

  // Bouton son : deuxième rangée, à gauche des boutons de zoom
  boutonSonSurvole() {
    return this.#sourisDans(this.positionPetitBoutonX(VITESSES.length - 3), this.positionZoomY, this.largeurPetitBouton, this.hauteurPetitBouton);
  }

  // Bouton qualité : deuxième rangée, à gauche du bouton son (trois colonnes de large)
  get largeurBoutonQualite() {
    return this.positionPetitBoutonX(2) + this.largeurPetitBouton - this.positionPetitBoutonX(0);
  }

  boutonQualiteSurvole() {
    return this.#sourisDans(this.positionPetitBoutonX(0), this.positionZoomY, this.largeurBoutonQualite, this.hauteurPetitBouton);
  }

  // La zone « Prochaine vague dans... » (ou « Préparation »), cliquable pour lancer la vague
  compteAReboursSurvole() {
    const u = this.echelle;
    const dans = (y, h) => this.#sourisDans(width / 2 - 150 * u, y * u, 300 * u, h * u);
    return dans(MARGE, 26) || dans(92, 30);
  }

  boutonModeSurvole() {
    if (this.sansConstruction) return false;
    return this.#sourisDans(this.positionBoutonModeX, this.positionBoutonModeY, this.largeurBoutonMode, this.hauteurBoutonMode);
  }

  // ---------- Panneau du Nexus (Monde 3) : en bas à droite, un onglet par branche ----------
  get geoNexus() {
    const u = this.echelle;
    const l = 340 * u;
    const hOnglet = 30 * u;
    const hLigne = 52 * u;
    const hPied = 36 * u;
    const lignes = Math.max(...PAR_BRANCHE.map((b) => b.length));
    const h = hOnglet + lignes * hLigne + hPied;
    if (this.panneauNexusGauche) return { x: MARGE * u, y: this.positionSurchargeY - ECART * u - h, l, h, hOnglet, hLigne, hPied };
    return { x: width - MARGE * u - l, y: height - MARGE * u - h, l, h, hOnglet, hLigne, hPied };
  }

  // Ce qui est sous la souris dans le panneau : un onglet, une amélioration, le bouton Surcharge (ou le fond du panneau)
  nexusSurvole() {
    if (!this.modeNexus) return null;
    const g = this.geoNexus;
    if (!this.#sourisDans(g.x, g.y, g.l, g.h)) return null;
    if (mouseY < g.y + g.hOnglet) return { type: 'onglet', index: Math.min(BRANCHES.length - 1, Math.floor((mouseX - g.x) / (g.l / BRANCHES.length))) };
    if (mouseY > g.y + g.h - g.hPied) return { type: 'surcharge' };
    const k = Math.floor((mouseY - g.y - g.hOnglet) / g.hLigne);
    const ligne = PAR_BRANCHE[this.ongletNexus][k];
    return ligne ? { type: 'amelioration', id: ligne.id } : { type: 'fond' };
  }

  #afficherNexus(jeu) {
    const u = this.echelle;
    const g = this.geoNexus;
    const nexus = jeu.base;
    const survol = this.nexusSurvole();
    panneau(g.x - 3 * u, g.y - 3 * u, g.l + 6 * u, g.h + 6 * u, { rayon: 10 * u });
    noStroke();

    // Onglets (un par branche) : la barre du bas montre la progression de la branche
    const largeurOnglet = g.l / BRANCHES.length;
    BRANCHES.forEach((b, i) => {
      const actif = i === this.ongletNexus;
      const x = g.x + i * largeurOnglet;
      fill(actif ? color(b.couleur[0] * 0.45, b.couleur[1] * 0.45, b.couleur[2] * 0.45) : color(30, 32, 50));
      stroke(actif || (survol && survol.type === 'onglet' && survol.index === i) ? 255 : 90);
      strokeWeight(actif ? 2 : 1);
      rect(x, g.y, largeurOnglet, g.hOnglet, 6 * u);
      noStroke();
      fill(...b.couleur);
      rect(x, g.y + g.hOnglet - 4 * u, largeurOnglet * nexus.progressionBranche(i), 4 * u);
      fill(actif ? 255 : 175);
      textAlign(CENTER, CENTER);
      textSize(8 * u);
      text(b.nom, x + largeurOnglet / 2, g.y + g.hOnglet / 2 - 2 * u);
    });

    // Lignes d'amélioration
    PAR_BRANCHE[this.ongletNexus].forEach((a, k) => {
      const y = g.y + g.hOnglet + k * g.hLigne;
      const niveau = nexus.niveau(a.id);
      const maxi = niveau >= a.max;
      const dispo = nexus.debloquee(a.id);
      const prix = nexus.prix(a.id);
      const argentOk = jeu.argentInfini || jeu.argent >= prix;
      const survole = survol && survol.type === 'amelioration' && survol.id === a.id;
      const couleur = BRANCHES[a.branche].couleur;
      const x0 = g.x + 10 * u;

      fill(survole && dispo && !maxi ? color(62, 66, 88) : color(34, 36, 54));
      stroke(survole && dispo && !maxi ? color(...couleur) : 62);
      strokeWeight(survole && dispo && !maxi ? 2 : 1);
      rect(g.x + 3 * u, y + 2 * u, g.l - 6 * u, g.hLigne - 4 * u, 7 * u);
      noStroke();

      textAlign(LEFT, TOP);
      textSize(10 * u);
      fill(dispo ? 255 : 120);
      text(a.nom, x0, y + 8 * u);
      textAlign(RIGHT, TOP);
      if (maxi) {
        fill(255, 215, 80);
        text('MAX', g.x + g.l - 10 * u, y + 8 * u);
      } else if (dispo) {
        fill(argentOk ? color(120, 230, 150) : color(240, 100, 100));
        text(prix + ' $', g.x + g.l - 10 * u, y + 8 * u);
      }

      textAlign(LEFT, TOP);
      textSize(8 * u);
      if (!dispo) {
        const [idRequis, niveauRequis] = a.requiert;
        fill(215, 120, 110);
        text('Requiert ' + this.#nomAmelioration(idRequis) + ' ' + niveauRequis, x0, y + 25 * u);
      } else {
        fill(200);
        text(a.desc(Math.min(niveau + 1, a.max)), x0, y + 25 * u);
      }

      // Une case par niveau
      const largeurCases = g.l - 20 * u;
      const pas = largeurCases / a.max;
      for (let i = 0; i < a.max; i++) {
        fill(i < niveau ? color(...couleur) : color(58, 60, 76));
        rect(x0 + i * pas, y + g.hLigne - 12 * u, pas - 2 * u, 4 * u);
      }
    });

    // Pied : Surcharge du Nexus
    const yp = g.y + g.h - g.hPied;
    const niv = nexus.niveau('surcharge');
    const survolPied = survol && survol.type === 'surcharge';
    fill(34, 36, 54);
    stroke(niv > 0 && (nexus.surchargePrete || nexus.surchargeActive) ? color(255, 215, 80) : survolPied ? 200 : 90);
    strokeWeight(nexus.surchargePrete || survolPied ? 2 : 1);
    rect(g.x + 3 * u, yp + 2 * u, g.l - 6 * u, g.hPied - 4 * u, 7 * u);
    noStroke();
    if (niv > 0) {
      fill(255, 215, 80, nexus.surchargeActive ? 200 : 90);
      rect(g.x + 3 * u, yp + g.hPied - 7 * u, (g.l - 6 * u) * nexus.surchargeProgression, 5 * u);
    }
    fill(niv > 0 ? 255 : 130);
    textAlign(CENTER, CENTER);
    textSize(9 * u);
    let libelle = 'Surcharge : achetez-la (TECHNO)';
    if (niv > 0) libelle = nexus.surchargeActive ? 'SURCHARGE ACTIVE !' : nexus.surchargePrete ? 'SURCHARGE [' + jeu.config.toucheNexus.toUpperCase() + ']' : 'Recharge...';
    text(libelle, g.x + g.l / 2, yp + g.hPied / 2 - 3 * u);
  }

  #nomAmelioration(id) {
    for (const branche of PAR_BRANCHE) {
      const a = branche.find((x) => x.id === id);
      if (a) return a.nom;
    }
    return id;
  }

  // ---------- Affichage ----------
  afficher(jeu) {
    this.#afficherVignette(jeu);
    this.#afficherHud(jeu);
    this.#afficherVague(jeu);
    this.#afficherBanniere(jeu);
    this.#afficherAnnonceQualite();
    if (!this.sansConstruction) this.#afficherBoutonMode(jeu);
    if (this.afficherAide) this.#afficherAideTouches(jeu);
    if (this.afficherDebug) this.#afficherDebug(jeu);
    this.#afficherPetitsBoutons(jeu);
    this.#afficherSurcharges(jeu);
    if (this.modeNexus) this.#afficherNexus(jeu);
    if (jeu.etat === 'CONSTRUCTION') this.#afficherCartes(jeu); // le menu n'existe qu'en construction
    if (jeu.etat === 'PAUSE') this.#afficherPause();
    if (jeu.etat === 'PACTE') jeu.run.afficherPacte();
    if (jeu.run && (jeu.etat === 'GAME_OVER' || jeu.etat === 'VICTOIRE')) jeu.run.afficherFin(jeu.etat === 'VICTOIRE');
    else if (jeu.etat === 'GAME_OVER') this.#afficherFin(jeu);
    else if (jeu.etat === 'VICTOIRE') this.#afficherVictoire(jeu);
    if (jeu.etat === 'INTRO') this.#afficherIntro(jeu);
  }

  // Panneau des touches, sous le HUD (à gauche)
  #afficherAideTouches(jeu) {
    const nb = jeu.catalogue.length;
    const lignes = (jeu.config.aideTouches ?? AIDE_TOUCHES).map(([touche, texte]) => {
      if (touche === '1-5') return ['1-' + nb, texte];
      if (touche === 'Q W E R Z') return [['Q', 'W', 'E', 'R', 'Z', 'I', 'O', 'J'].slice(0, nb).join(' '), texte];
      return [touche, texte];
    });
    lignes.push(...jeu.config.aide); // règle spéciale du monde
    const u = this.echelle;
    const x = MARGE * u;
    const y = 96 * u;
    // Mode Infini : la liste se resserre pour ne pas passer sous le panneau du Nexus
    const place = this.panneauNexusGauche ? this.geoNexus.y - y - 10 * u : Infinity;
    const ligne = Math.max(9 * u, Math.min(14 * u, place / lignes.length));
    textSize(Math.min(9 * u, ligne - 2 * u));
    textAlign(LEFT, TOP);
    // Colonnes mesurées sur le texte : « [Q W E R Z I O J] » ne chevauche plus sa description
    const colonne = Math.max(...lignes.map(([touche]) => textWidth('[' + touche + ']'))) + 8 * u;
    const largeur = colonne + Math.max(...lignes.map(([, texte]) => textWidth(texte))) + 12 * u;
    panneau(x - 6 * u, y - 6 * u, largeur, lignes.length * ligne + 12 * u, { rayon: 8 * u, alpha: 0.78 });
    noStroke();
    lignes.forEach(([touche, texte], k) => {
      fill(255, 215, 80);
      text('[' + touche + ']', x, y + k * ligne);
      fill(215);
      text(texte, x + colonne, y + k * ligne);
    });
  }

  // Message temporaire sous le numéro de vague (changement de qualité, baisse automatique)
  #afficherAnnonceQualite() {
    const texte = Qualite.annonce;
    if (texte === null) return;
    const u = this.echelle;
    textSize(9 * u);
    textAlign(CENTER, CENTER);
    panneau(width / 2 - (texte.length * 4.5 + 10) * u, 92 * u, (texte.length * 9 + 20) * u, 22 * u, { accent: OR, rayon: 7 * u });
    noStroke();
    fill(255, 215, 80);
    text(texte, width / 2, 103 * u);
  }

  // Panneau DEBUG / ADMIN : à part, en haut à droite sous les boutons (touches de test, avec leur état)
  #afficherDebug(jeu) {
    const u = this.echelle;
    const lignes = [
      ['A', 'Argent infini', jeu.argentInfini],
      ['K', 'Kill en 1 coup', jeu.tueurInstantane],
      ['T', 'Tuer la vague', null],
      ['N', 'Sauter a la finale', null],
      ['L', 'Monde suivant', null],
    ];
    const largeur = 250 * u;
    const ligne = 14 * u;
    const x = width - MARGE * u - largeur + 6 * u;
    const y = this.positionZoomY + this.hauteurPetitBouton + 26 * u;
    panneau(x - 6 * u, y - 24 * u, largeur, 24 * u + lignes.length * ligne + 10 * u, { accent: [240, 80, 90], rayon: 8 * u, alpha: 0.85 });
    noStroke();
    textSize(9 * u);
    textAlign(LEFT, TOP);
    fill(255, 110, 110);
    text('DEBUG / ADMIN  [D]', x, y - 17 * u);
    lignes.forEach(([touche, texte, actif], k) => {
      const yk = y + k * ligne;
      fill(255, 215, 80);
      text('[' + touche + ']', x, yk);
      fill(215);
      text(texte, x + 34 * u, yk);
      if (actif === null) return;
      textAlign(RIGHT, TOP);
      fill(actif ? color(120, 230, 150) : color(150));
      text(actif ? 'ON' : 'OFF', x + largeur - 12 * u, yk);
      textAlign(LEFT, TOP);
    });
  }

  // En haut à gauche : argent, PV de la base, ennemis restants
  #afficherHud(jeu) {
    const u = this.echelle;
    const argent = 'Argent : ' + (jeu.argentInfini ? 'INFINI' : jeu.argent + ' $');
    const ratio = jeu.base.pv / jeu.base.pvMax;
    const pv = 'PV : ' + Math.ceil(jeu.base.pv) + ' / ' + jeu.base.pvMax;
    const tx = MARGE * u + 27 * u;

    textSize(14 * u);
    const largeur = Math.max(236 * u, tx + Math.max(textWidth(argent), textWidth(pv)) + 6 * u);
    panneau(7 * u, 7 * u, largeur, 82 * u, { rayon: 10 * u });
    iconePiece(MARGE * u + 9 * u, MARGE * u + 7 * u, 9 * u);
    iconeCoeur(MARGE * u + 9 * u, 49 * u, 8 * u, ratio > 0.35 ? [240, 80, 110] : [255, 60, 60]);
    iconeCrane(MARGE * u + 9 * u, 75 * u, 8 * u);

    noStroke();
    textAlign(LEFT, TOP);
    fill(255, 215, 80);
    text(argent, tx, MARGE * u);
    fill(ratio > 0.35 ? color(130, 240, 160) : color(255, 110, 110));
    text(pv, tx, 40 * u);
    jauge(drawingContext, tx, 57 * u, largeur - tx - 10 * u, 5 * u, ratio, ratio > 0.5 ? '#63e07a' : ratio > 0.25 ? '#ffd23f' : '#ff5466');

    noStroke();
    textSize(11 * u);
    fill(225, 220, 245);
    text('Ennemis restants : ' + jeu.ennemisRestants, tx, 70 * u);
  }

  // En haut au milieu : numéro de la vague
  // Voile rouge : pulsation quand la base est presque détruite, flash bref à chaque coup reçu
  #afficherVignette(jeu) {
    if (jeu.etat === 'INTRO' || jeu.etat === 'VICTOIRE') return;
    const part = jeu.base.pv / jeu.base.pvMax;
    const faible = part > 0 && part < 0.3 ? (0.3 - part) / 0.3 : 0;
    const pouls = faible * (0.3 + 0.2 * Math.sin(frameCount * 0.12));
    const force = Math.max(pouls, Effets.flash * 0.55);
    if (force < 0.02) return;
    const ctx = drawingContext;
    const degrade = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.hypot(width, height) / 2);
    degrade.addColorStop(0, 'rgba(255, 30, 30, 0)');
    degrade.addColorStop(1, 'rgba(255, 30, 30, ' + force.toFixed(3) + ')');
    ctx.save();
    ctx.fillStyle = degrade;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Grand titre qui s'affiche puis s'efface au début de chaque vague
  #afficherBanniere(jeu) {
    const numero = jeu.vagues.numero;
    if (numero !== this.#vagueVue) {
      this.#vagueVue = numero;
      if (numero > 0) {
        const finale = jeu.vagues.estVagueFinale;
        const boss = jeu.vagues.estVagueBoss;
        this.#banniere = { texte: finale ? 'VAGUE FINALE' : boss ? 'VAGUE ' + numero + ' : BOSS' : 'VAGUE ' + numero, couleur: finale || boss ? [255, 110, 100] : [255, 215, 80], debut: frameCount };
      }
    }
    if (!this.#banniere || jeu.etat === 'INTRO') return;
    const age = frameCount - this.#banniere.debut;
    const DUREE = 120;
    if (age > DUREE) {
      this.#banniere = null;
      return;
    }
    const alpha = age < 15 ? age / 15 : age > DUREE - 35 ? (DUREE - age) / 35 : 1;
    const u = this.echelle;
    const glisse = (1 - Math.min(1, age / 15)) * 30 * u;
    textAlign(CENTER, CENTER);
    textSize(38 * u);
    noStroke();
    const y = height * 0.26 - glisse;
    const demi = (textWidth(this.#banniere.texte) / 2 + 40 * u) * Math.min(1, age / 12);
    const ctx = drawingContext;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    const d = ctx.createLinearGradient(width / 2 - demi - 60 * u, 0, width / 2 + demi + 60 * u, 0);
    d.addColorStop(0, 'rgba(28,20,51,0)');
    d.addColorStop(0.18, 'rgba(28,20,51,0.85)');
    d.addColorStop(0.82, 'rgba(28,20,51,0.85)');
    d.addColorStop(1, 'rgba(28,20,51,0)');
    ctx.fillStyle = d;
    ctx.fillRect(width / 2 - demi - 60 * u, y - 34 * u, (demi + 60 * u) * 2, 68 * u);
    ctx.fillStyle = 'rgba(' + this.#banniere.couleur + ',0.9)';
    for (const bord of [-34, 31]) ctx.fillRect(width / 2 - demi, y + bord * u, demi * 2, 3 * u);
    ctx.restore();
    titre(this.#banniere.texte, width / 2, y, this.#banniere.couleur, 4 * u, 255 * alpha);
  }

  #afficherVague(jeu) {
    const u = this.echelle;
    const vagues = jeu.vagues;
    const prepa = 'Préparation' + (jeu.ennemisRestants === 0 ? ' : ' + vagues.secondesAvantVague + ' s' : '');
    const nom = vagues.numero === 0 ? prepa : 'Vague ' + vagues.numero + (Number.isFinite(vagues.derniere) ? ' / ' + vagues.derniere : ''); // Mode Infini : pas de total
    textSize(18 * u);
    const alerte = vagues.estVagueFinale ? OR : vagues.estVagueBoss ? [240, 80, 90] : null;
    const l = textWidth(nom) + 34 * u;
    panneau(width / 2 - l / 2, 9 * u, l, 32 * u, { accent: alerte, rayon: 9 * u });
    textAlign(CENTER, TOP);
    titre(nom, width / 2, MARGE * u, [255, 255, 255], 2 * u);
    textSize(11 * u);
    if (vagues.estVagueFinale) titre('VAGUE FINALE', width / 2, 46 * u, [255, 215, 80], 1.6 * u);
    else if (vagues.estVagueBoss) titre('BOSS', width / 2, 46 * u, [255, 90, 90], 1.6 * u);
    textSize(8 * u);
    titre(jeu.config.nom, width / 2, 64 * u, [215, 208, 235], 1.2 * u);
    if (vagues.numero > 0 && !vagues.estVagueFinale && jeu.ennemisRestants === 0) {
      textSize(9 * u);
      titre('Prochaine vague dans ' + vagues.secondesAvantVague + ' s', width / 2, 98 * u, [150, 240, 180], 1.4 * u); // vague vidée : le compte à rebours tourne
    }
    if (jeu.secondesSautables > 0) {
      textSize(8 * u);
      titre('[ESPACE] ou clic : maintenant', width / 2, 112 * u, [150, 240, 180], 1.2 * u);
    }
    const mutateur = vagues.modificateur; // Mode Infini : bandeau du modificateur de la vague
    if (mutateur !== null && vagues.numero > 0) {
      textSize(9 * u);
      titre(mutateur.nom + ' : ' + mutateur.desc, width / 2, 80 * u, [255, 180, 70], 1.4 * u);
    }
  }

  #dessinerBouton(x, y, largeur, hauteur, actif, survole) {
    bouton(x, y, largeur, hauteur, { actif, survole, rayon: 7 * this.echelle });
    noStroke();
  }

  // Haut-parleur : ondes = son activé, croix rouge = son coupé
  #afficherBoutonSon() {
    const u = this.echelle;
    const x = this.positionPetitBoutonX(VITESSES.length - 3);
    this.#dessinerBouton(x, this.positionZoomY, this.largeurPetitBouton, this.hauteurPetitBouton, false, this.boutonSonSurvole());
    const cx = x + this.largeurPetitBouton / 2 - 4 * u;
    const cy = this.positionZoomY + this.hauteurPetitBouton / 2;
    push();
    noStroke();
    fill(255);
    rect(cx - 8 * u, cy - 3 * u, 4 * u, 6 * u);
    triangle(cx - 4 * u, cy - 3 * u, cx + 3 * u, cy - 8 * u, cx + 3 * u, cy + 8 * u);
    triangle(cx - 4 * u, cy + 3 * u, cx + 3 * u, cy - 8 * u, cx + 3 * u, cy + 8 * u);
    noFill();
    strokeWeight(2 * u);
    if (Son.muet) {
      stroke(240, 80, 80);
      line(cx + 6 * u, cy - 5 * u, cx + 14 * u, cy + 5 * u);
      line(cx + 6 * u, cy + 5 * u, cx + 14 * u, cy - 5 * u);
    } else {
      stroke(255);
      arc(cx + 4 * u, cy, 8 * u, 10 * u, -Math.PI / 3, Math.PI / 3);
      arc(cx + 4 * u, cy, 16 * u, 20 * u, -Math.PI / 3, Math.PI / 3);
    }
    pop();
  }

  #afficherBoutonMode(jeu) {
    const u = this.echelle;
    const construction = (jeu.etat === 'PAUSE' ? jeu.etatAvantPause : jeu.etat) === 'CONSTRUCTION';
    this.#dessinerBouton(this.positionBoutonModeX, this.positionBoutonModeY, this.largeurBoutonMode, this.hauteurBoutonMode, construction, this.boutonModeSurvole());
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(11 * u);
    text(
      'Mode : ' + (construction ? 'CONSTRUCTION' : 'NAVIGATION'),
      this.positionBoutonModeX + this.largeurBoutonMode / 2,
      this.positionBoutonModeY + this.hauteurBoutonMode / 2
    );
  }

  // x1 / x2 / x3 puis pause (deux barres)
  #afficherPetitsBoutons(jeu) {
    const u = this.echelle;
    const survolee = this.vitesseSurvolee();
    textAlign(CENTER, CENTER);
    textSize(12 * u);
    for (let i = 0; i < VITESSES.length; i++) {
      const x = this.positionPetitBoutonX(i);
      this.#dessinerBouton(x, this.positionPetitBoutonY, this.largeurPetitBouton, this.hauteurPetitBouton, jeu.vitesse === VITESSES[i], survolee === VITESSES[i]);
      fill(255);
      text('x' + VITESSES[i], x + this.largeurPetitBouton / 2, this.positionPetitBoutonY + this.hauteurPetitBouton / 2);
    }
    const xp = this.positionPetitBoutonX(VITESSES.length);
    this.#dessinerBouton(xp, this.positionPetitBoutonY, this.largeurPetitBouton, this.hauteurPetitBouton, jeu.etat === 'PAUSE', this.boutonPauseSurvole());
    fill(255);
    const centreX = xp + this.largeurPetitBouton / 2;
    const centreY = this.positionPetitBoutonY + this.hauteurPetitBouton / 2;
    rect(centreX - 7 * u, centreY - 8 * u, 5 * u, 16 * u);
    rect(centreX + 2 * u, centreY - 8 * u, 5 * u, 16 * u);

    this.#afficherBoutonSon();
    this.#dessinerBouton(this.positionPetitBoutonX(0), this.positionZoomY, this.largeurBoutonQualite, this.hauteurPetitBouton, false, this.boutonQualiteSurvole());
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(9 * u);
    text(Qualite.libelle, this.positionPetitBoutonX(0) + this.largeurBoutonQualite / 2, this.positionZoomY + this.hauteurPetitBouton / 2);
    textSize(12 * u);

    // Boutons de zoom
    const survoleZoom = this.zoomSurvole();
    ['moins', 'plus', 'reset'].forEach((nom, k) => {
      const x = this.positionPetitBoutonX(VITESSES.length - 2 + k);
      this.#dessinerBouton(x, this.positionZoomY, this.largeurPetitBouton, this.hauteurPetitBouton, false, survoleZoom === nom);
      fill(255);
      textAlign(CENTER, CENTER);
      text(['-', '+', '1:1'][k], x + this.largeurPetitBouton / 2, this.positionZoomY + this.hauteurPetitBouton / 2);
    });
  }

  // Verrouillé (n/max) -> prêt [touche] -> ACTIF (barre qui se vide) -> recharge (barre qui se remplit)
  #afficherSurcharges(jeu) {
    const u = this.echelle;
    const total = jeu.catalogue.length;
    const touches = ['Q', 'W', 'E', 'R', 'Z', 'I', 'O', 'J'];
    const y = this.positionSurchargeY;
    const h = this.hauteurBoutonSurcharge;
    const l = this.largeurCarte;
    const survolee = this.surchargeSurvolee(total);
    for (let i = 0; i < total; i++) {
      const modele = jeu.catalogue[i];
      const surcharge = jeu.surcharges[i];
      const debloquee = jeu.estComplet(i);
      const x = this.positionCarteX(i, total);
      const pret = debloquee && (surcharge.prete || surcharge.active);
      panneau(x, y, l, h, { accent: pret ? modele.couleur : null, rayon: 7 * u, epais: surcharge.prete || survolee === i ? 3 : 2 });
      noStroke();
      if (debloquee) {
        fill(...modele.couleur, surcharge.active ? 110 : 45);
        rect(x + 2 * u, y + 2 * u, Math.max(0, l - 4 * u) * surcharge.progression, h - 4 * u, 5 * u);
      }
      fill(debloquee ? 255 : 130);
      textAlign(CENTER, CENTER);
      textSize(9 * u);
      let libelle = 'OVERCHARGE ' + Math.min(jeu.nbPosees(i), jeu.seuil(i)) + '/' + jeu.seuil(i);
      if (debloquee) libelle = surcharge.active ? 'ACTIF !' : surcharge.prete ? 'OVERCHARGE [' + touches[i] + ']' : 'Recharge...';
      text(libelle, x + l / 2, y + h / 2);
    }
  }

  #afficherCartes(jeu) {
    const u = this.echelle;
    const total = jeu.catalogue.length;
    const y = this.positionCarteY;

    for (let i = 0; i < total; i++) {
      const modele = jeu.catalogue[i];
      const x = this.positionCarteX(i, total);
      const verrou = !jeu.zones[i];
      const prix = verrou ? modele.prixZone : jeu.prixTourelle(i);
      const complet = jeu.estPlein(i);
      const choisie = i === jeu.indexModele;

      panneau(x, y, this.largeurCarte, this.hauteurCarte, { accent: choisie ? modele.couleur : null, rayon: 9 * u, epais: 3, alpha: verrou ? 0.82 : 0.96 });
      const k = Math.min(1, this.largeurCarte / (168 * u)); // 1 = carte pleine largeur
      const cxIcone = x + 26 * u * k;
      const tx = x + 52 * u * k;
      medaillon(cxIcone, y + this.hauteurCarte / 2, 20 * u * k, modele.couleur, verrou ? 0.55 : 1);
      modele.dessinerTriangle(cxIcone, y + this.hauteurCarte / 2 + 2 * u * k, -Math.PI / 2, 0.78 * u * k);
      noStroke();

      textAlign(LEFT, TOP);
      fill(255);
      textSize(11 * u * k);
      text(modele.nom, tx, y + 8 * u);
      textAlign(RIGHT, TOP);
      fill(165);
      textSize(9 * u * k);
      text('[' + (i + 1) + ']', x + this.largeurCarte - 6 * u, y + 6 * u);
      textAlign(LEFT, TOP);

      textSize((verrou ? 10 : 13) * u * k);
      fill(complet ? 150 : jeu.argent >= prix || jeu.argentInfini ? color(120, 230, 150) : color(240, 100, 100));
      text(complet ? 'COMPLET' : verrou ? (jeu.zoneDebloquable(i) ? (k < 0.85 ? '' : 'ZONE ') + prix + ' $' : k < 0.85 ? 'BLOQUÉ' : 'TOUT ACHETER') : prix + ' $', tx, y + 27 * u);

      textSize(9 * u * k);
      const elite = jeu.eliteDisponible(i); // type complet et tout au max : une tourelle peut passer élite
      fill(elite ? color(255, 215, 80) : 210);
      let compte = jeu.nbPosees(i) + ' / ' + modele.maximum;
      if (verrou) compte = k < 0.85 ? 'Fermée' : 'Verrouillée';
      else if (elite) compte = k < 0.85 ? 'ELITE !' : 'ELITE DISPO !';
      else if (jeu.elites[i]) compte += k < 0.85 ? ' E' : ' - ELITE';
      text(compte, tx, y + 48 * u);
    }
  }

  // ---------- Menu pause ----------
  // Boutons du menu pause (id, libellé) ; recommencer et quitter demandent une confirmation
  get boutonsPause() {
    const ids = ['reprendre', 'recommencer', 'son', 'volume', 'secousses', 'qualite', 'rendu', 'menu'];
    const libelles = {
      reprendre: 'REPRENDRE',
      recommencer: 'RECOMMENCER',
      son: Son.muet ? 'SON : COUPÉ' : 'SON : ACTIVÉ',
      volume: 'VOLUME : ' + Son.volume + ' %',
      secousses: 'SECOUSSES : ' + (Effets.actif ? 'OUI' : 'NON'),
      qualite: Qualite.libelle.toUpperCase(),
      rendu: Rendu3D.erreur ? 'RENDU : 2D (3D INDISPONIBLE)' : 'RENDU : ' + Rendu3D.libelle,
      menu: 'MENU PRINCIPAL',
    };
    return ids.map((id, i) => ({
      id,
      libelle: this.confirmationPause === i && (id === 'recommencer' || id === 'menu') ? 'CONFIRMER ?' : libelles[id],
    }));
  }

  // Rectangle du bouton i du menu pause
  #rectBoutonPause(i) {
    const u = this.echelle;
    const l = 340 * u;
    const h = 40 * u;
    const ecart = 12 * u;
    const total = this.boutonsPause.length * h + (this.boutonsPause.length - 1) * ecart;
    const y0 = height / 2 - total / 2 + 36 * u;
    return { x: width / 2 - l / 2, y: y0 + i * (h + ecart), w: l, h };
  }

  // Index du bouton du menu pause sous la souris (-1 si aucun)
  pauseSurvole() {
    for (let i = 0; i < this.boutonsPause.length; i++) {
      const r = this.#rectBoutonPause(i);
      if (this.#sourisDans(r.x, r.y, r.w, r.h)) return i;
    }
    return -1;
  }

  #afficherPause() {
    const u = this.echelle;
    noStroke();
    fill(14, 8, 30, 160);
    rect(0, 0, width, height);
    const r0 = this.#rectBoutonPause(0);
    const bas = this.#rectBoutonPause(this.boutonsPause.length - 1);
    panneau(width / 2 - 215 * u, r0.y - 92 * u, 430 * u, bas.y + bas.h - r0.y + 148 * u, { accent: OR, rayon: 16 * u });
    textAlign(CENTER, CENTER);
    textSize(28 * u);
    titre('PAUSE', width / 2, r0.y - 50 * u, [255, 215, 80], 3 * u);

    const survole = this.pauseSurvole();
    if (survole !== -1 && survole !== this.selectionPause && (pmouseX !== mouseX || pmouseY !== mouseY)) {
      this.selectionPause = survole; // la souris prend la main
      Son.jouer('survol');
    }
    this.boutonsPause.forEach((choix, i) => {
      const r = this.#rectBoutonPause(i);
      const choisi = i === this.selectionPause;
      const alerte = this.confirmationPause === i;
      bouton(r.x, r.y, r.w, r.h, { actif: false, survole: choisi, accent: alerte ? [255, 110, 100] : OR, rayon: 9 * u });
      noStroke();
      fill(alerte ? color(255, 160, 150) : choisi ? color(255, 215, 80) : 225);
      textSize(12 * u);
      text(choix.libelle, r.x + r.w / 2, r.y + r.h / 2 - 1);
    });
    const dernier = this.#rectBoutonPause(this.boutonsPause.length - 1);
    fill(255, 255, 255, 140);
    textSize(9 * u);
    text('Échap ou P : reprendre   |   Flèches + Entrée', width / 2, dernier.y + dernier.h + 30 * u);
  }

  // Coupe un texte en lignes qui tiennent dans `largeurMax` (la taille du texte doit être réglée avant)
  #decouper(texte, largeurMax) {
    const lignes = [];
    let courante = '';
    for (const mot of texte.split(' ')) {
      const essai = courante === '' ? mot : courante + ' ' + mot;
      if (courante !== '' && textWidth(essai) > largeurMax) {
        lignes.push(courante);
        courante = mot;
      } else {
        courante = essai;
      }
    }
    if (courante !== '') lignes.push(courante);
    return lignes;
  }

  // Écran d'introduction d'un monde : ses spécificités, avant de commencer (touche ou clic pour lancer)
  #afficherIntro(jeu) {
    const intro = jeu.config.intro;
    if (!intro) return;
    const u = this.echelle;
    const largeur = Math.min(920 * u, width - 40 * u);
    const marge = 28 * u;
    const hLigne = 16 * u;
    textSize(10 * u);
    const blocs = intro.entrees.map(([titre, texte]) => ({ titre, lignes: this.#decouper(texte, largeur - 2 * marge - 16 * u) }));
    const hauteurBlocs = blocs.reduce((somme, b) => somme + (1 + b.lignes.length) * hLigne + 8 * u, 0);
    const hauteur = 2 * marge + 44 * u + hauteurBlocs + 30 * u;
    const x = (width - largeur) / 2;
    const y = Math.max(8 * u, (height - hauteur) / 2);

    noStroke();
    fill(14, 8, 30, 185);
    rect(0, 0, width, height);
    panneau(x, y, largeur, hauteur, { accent: OR, rayon: 16 * u, epais: 3, alpha: 0.98 });
    textAlign(CENTER, TOP);
    textSize(22 * u);
    titre(intro.titre, width / 2, y + marge, [255, 215, 80], 3 * u);

    textAlign(LEFT, TOP);
    textSize(10 * u);
    let ligneY = y + marge + 44 * u;
    for (const bloc of blocs) {
      fill(120, 230, 150);
      text(bloc.titre.toUpperCase(), x + marge, ligneY);
      ligneY += hLigne;
      fill(225);
      for (const ligne of bloc.lignes) {
        text(ligne, x + marge + 16 * u, ligneY);
        ligneY += hLigne;
      }
      ligneY += 8 * u;
    }
    textAlign(CENTER, TOP);
    textSize(12 * u);
    fill(255, 255, 255, 150 + 100 * Math.sin(frameCount * 0.08));
    text('Clique ou appuie sur une touche pour commencer', width / 2, y + hauteur - marge - 4 * u);
  }

  #afficherFin(jeu) {
    const u = this.echelle;
    noStroke();
    fill(14, 8, 30, 170);
    rect(0, 0, width, height);
    panneau(width / 2 - 320 * u, height / 2 - 92 * u, 640 * u, 244 * u, { accent: [240, 80, 100], rayon: 16 * u, epais: 3 });
    textAlign(CENTER, CENTER);
    textSize(32 * u);
    titre('BASE DÉTRUITE', width / 2, height / 2 - 40 * u, [255, 110, 120], 4 * u);
    noStroke();
    fill(255);
    textSize(14 * u);
    text('Tu as atteint la vague ' + jeu.vagues.numero, width / 2, height / 2 + 20 * u);
    text('Appuie sur R ou Entrée pour rejouer', width / 2, height / 2 + 54 * u);
    fill(jeu.nouveauRecord ? color(255, 215, 80) : 190);
    text(jeu.nouveauRecord ? 'NOUVEAU RECORD !' : 'Record : vague ' + jeu.record, width / 2, height / 2 + 88 * u);
    fill(190);
    text('Échap : menu principal', width / 2, height / 2 + 122 * u);
  }

  // Fin d'un monde : la dernière vague est vidée
  #afficherVictoire(jeu) {
    if (jeu.estFinHistoire) {
      this.#afficherFelicitations(jeu);
      return;
    }
    const u = this.echelle;
    noStroke();
    fill(14, 8, 30, 170);
    rect(0, 0, width, height);
    panneau(width / 2 - 340 * u, height / 2 - 122 * u, 680 * u, 246 * u, { accent: OR, rayon: 16 * u, epais: 3 });
    textAlign(CENTER, CENTER);
    textSize(30 * u);
    titre('MONDE ' + jeu.monde + ' TERMINÉ !', width / 2, height / 2 - 70 * u, [255, 215, 80], 4 * u);
    noStroke();
    fill(255);
    textSize(12 * u);
    text(jeu.config.victoire, width / 2, height / 2 - 24 * u);
    text('Base : ' + Math.ceil(jeu.base.pv) + ' / ' + jeu.base.pvMax + ' PV', width / 2, height / 2 + 8 * u);
    textSize(14 * u);
    fill(120, 230, 150);
    text('ENTRÉE : passer au ' + jeu.nomMondeSuivant, width / 2, height / 2 + 56 * u);
    fill(190);
    text('R : rejouer ce monde   |   Échap : menu', width / 2, height / 2 + 90 * u);
  }

  // Fin du mode Histoire : écran de félicitations avec confettis
  #afficherFelicitations(jeu) {
    const u = this.echelle;
    noStroke();
    fill(8, 10, 24, 225);
    rect(0, 0, width, height);

    if (Qualite.niveau.animations) {
      const palette = [[255, 215, 80], [120, 230, 150], [190, 140, 255], [255, 150, 90], [110, 200, 255]];
      for (let i = 0; i < 70; i++) {
        const vitesse = 1.2 + (i % 4) * 0.6;
        const x = ((i * 131) % width) + Math.sin(frameCount * 0.03 + i) * 22 * u;
        const y = (frameCount * vitesse + i * 57) % (height + 40) - 20;
        fill(...palette[i % palette.length], 200);
        rect(x, y, 7 * u, 11 * u);
      }
    }

    textAlign(CENTER, CENTER);
    textSize(38 * u);
    titre('FÉLICITATIONS !', width / 2, height / 2 - 130 * u, [255, 215, 80], 5 * u);
    noStroke();
    fill(255);
    textSize(13 * u);
    text('Tu as terminé le mode Histoire.', width / 2, height / 2 - 78 * u);
    text('La Plaine, le Volcan et le Nexus sont sauvés.', width / 2, height / 2 - 52 * u);
    textSize(11 * u);
    fill(190);
    text('Base : ' + Math.ceil(jeu.base.pv) + ' / ' + jeu.base.pvMax + ' PV', width / 2, height / 2 - 18 * u);

    fill(120, 230, 150);
    textSize(14 * u);
    text('NOUVEAUX MODES DÉBLOQUÉS', width / 2, height / 2 + 36 * u);
    fill(190, 140, 255);
    textSize(12 * u);
    text('INFINI : survis le plus longtemps possible', width / 2, height / 2 + 66 * u);
    fill(255, 150, 90);
    text('ROGUELIKE : les serments et ta Némésis', width / 2, height / 2 + 90 * u);

    fill(255, 255, 255, 170 + 85 * Math.sin(frameCount * 0.08));
    textSize(14 * u);
    text('ENTRÉE : retour au menu', width / 2, height / 2 + 140 * u);
    fill(190);
    textSize(10 * u);
    text('R : rejouer ce monde   |   Échap : menu', width / 2, height / 2 + 170 * u);
  }
}
