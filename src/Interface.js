export const VITESSES = [1, 2, 3, 5, 10]; // vitesses proposées (boutons + touche V)
const GRIS_PANNEAU = [48, 50, 52]; // fond des boutons et cartes (gris mat, rectangles sans arrondi)
const MARGE = 16;
const ECART = 8;

// Interface en coordonnées ÉCRAN : HUD, vague, boutons (mode, vitesse, pause), cartes de tourelles, écrans de pause et de fin.
export default class Interface {
  // Taille de l'interface : suit la fenêtre, avec des bornes pour rester lisible
  get echelle() {
    return Math.min(1.5, Math.max(0.75, Math.min(width, height) / 900));
  }

  // ---------- Géométrie ----------
  get largeurCarte() {
    return 170 * this.echelle;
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

  get positionBoutonModeX() {
    return MARGE * this.echelle;
  }

  get positionBoutonModeY() {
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

  boutonModeSurvole() {
    return this.#sourisDans(this.positionBoutonModeX, this.positionBoutonModeY, this.largeurBoutonMode, this.hauteurBoutonMode);
  }

  // ---------- Affichage ----------
  afficher(jeu) {
    this.#afficherHud(jeu);
    this.#afficherVague(jeu);
    this.#afficherBoutonMode(jeu);
    this.#afficherPetitsBoutons(jeu);
    this.#afficherSurcharges(jeu);
    if (jeu.etat === 'CONSTRUCTION') this.#afficherCartes(jeu); // le menu n'existe qu'en construction
    if (jeu.etat === 'PAUSE') this.#afficherPause();
    if (jeu.etat === 'GAME_OVER') this.#afficherFin(jeu);
  }

  // En haut à gauche : argent, PV de la base, ennemis restants
  #afficherHud(jeu) {
    const u = this.echelle;
    noStroke();
    textAlign(LEFT, TOP);

    textSize(14 * u);
    fill(255, 215, 80);
    text('Argent : ' + (jeu.argentInfini ? 'INFINI' : jeu.argent + ' $'), MARGE * u, MARGE * u);

    const ratio = jeu.base.pv / jeu.base.pvMax;
    fill(ratio > 0.35 ? color(120, 230, 150) : color(240, 100, 100));
    text('PV : ' + Math.ceil(jeu.base.pv) + ' / ' + jeu.base.pvMax, MARGE * u, 42 * u);

    textSize(11 * u);
    fill(225);
    text('Ennemis restants : ' + jeu.ennemisRestants, MARGE * u, 70 * u);
  }

  // En haut au milieu : numéro de la vague
  #afficherVague(jeu) {
    const u = this.echelle;
    const vagues = jeu.vagues;
    noStroke();
    fill(255);
    textAlign(CENTER, TOP);
    textSize(18 * u);
    if (vagues.numero === 0) text('Préparation', width / 2, MARGE * u);
    else text('Vague ' + vagues.numero, width / 2, MARGE * u);
    textSize(11 * u);
    if (vagues.estAnarchie) {
      fill(240, 100, 100);
      text('ANARCHIE', width / 2, 44 * u);
    } else if (vagues.estVagueBoss) {
      fill(180, 0, 0);
      text('BOSS', width / 2, 44 * u);
    }
  }

  #dessinerBouton(x, y, largeur, hauteur, actif, survole) {
    fill(actif ? color(95, 100, 110) : color(...GRIS_PANNEAU));
    stroke(actif || survole ? 255 : 120);
    strokeWeight(2);
    rect(x, y, largeur, hauteur);
    noStroke();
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
    const touches = ['Q', 'W', 'E', 'R'];
    const y = this.positionSurchargeY;
    const h = this.hauteurBoutonSurcharge;
    const l = this.largeurCarte;
    const survolee = this.surchargeSurvolee(total);
    for (let i = 0; i < total; i++) {
      const modele = jeu.catalogue[i];
      const surcharge = jeu.surcharges[i];
      const debloquee = jeu.estComplet(i);
      const x = this.positionCarteX(i, total);
      fill(...GRIS_PANNEAU);
      stroke(debloquee && (surcharge.prete || surcharge.active) ? color(...modele.couleur) : 90);
      strokeWeight(debloquee && (surcharge.prete || survolee === i) ? 2 : 1);
      rect(x, y, l, h);
      noStroke();
      if (debloquee) {
        fill(...modele.couleur, surcharge.active ? 200 : 90);
        rect(x, y + h - 4 * u, l * surcharge.progression, 4 * u);
      }
      fill(debloquee ? 255 : 130);
      textAlign(CENTER, CENTER);
      textSize(9 * u);
      let libelle = 'OVERCHARGE ' + jeu.nbPosees(i) + '/' + modele.maximum;
      if (debloquee) libelle = surcharge.active ? 'ACTIF !' : surcharge.prete ? 'OVERCHARGE [' + touches[i] + ']' : 'Recharge...';
      text(libelle, x + l / 2, y + h / 2 - 2 * u);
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
      const complet = jeu.estComplet(i);
      const choisie = i === jeu.indexModele;

      fill(...GRIS_PANNEAU);
      stroke(choisie ? color(...modele.couleur) : verrou ? 70 : 120);
      strokeWeight(choisie ? 3 : 1);
      rect(x, y, this.largeurCarte, this.hauteurCarte);

      modele.dessinerTriangle(x + 26 * u, y + this.hauteurCarte / 2, -Math.PI / 2, 0.9 * u);
      noStroke();

      textAlign(LEFT, TOP);
      fill(255);
      textSize(11 * u);
      text(modele.nom, x + 52 * u, y + 8 * u);

      textSize((verrou ? 10 : 13) * u);
      fill(complet ? 150 : jeu.argent >= prix || jeu.argentInfini ? color(120, 230, 150) : color(240, 100, 100));
      text(complet ? 'COMPLET' : verrou ? 'ZONE ' + prix + ' $' : prix + ' $', x + 52 * u, y + 26 * u);

      textSize(9 * u);
      const elite = jeu.eliteDisponible(i); // type complet et tout au max : une tourelle peut passer élite
      fill(elite ? color(255, 215, 80) : 210);
      let compte = jeu.nbPosees(i) + ' / ' + modele.maximum;
      if (verrou) compte = 'Verrouillée';
      else if (elite) compte = 'ELITE DISPO !';
      else if (jeu.elites[i]) compte += ' - ELITE';
      text(compte, x + 52 * u, y + 48 * u);
    }
  }

  // Voile noir à 15 % d'opacité sur tout l'écran
  #afficherPause() {
    const u = this.echelle;
    noStroke();
    fill(0, 0, 0, 38);
    rect(0, 0, width, height);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(28 * u);
    text('Jeu mis en pause', width / 2, height / 2 - 20 * u);
    textSize(12 * u);
    text('Cliquez n\'importe où pour reprendre', width / 2, height / 2 + 24 * u);
  }

  #afficherFin(jeu) {
    const u = this.echelle;
    noStroke();
    fill(0, 0, 0, 170);
    rect(0, 0, width, height);
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(32 * u);
    text('BASE DÉTRUITE', width / 2, height / 2 - 40 * u);
    textSize(14 * u);
    text('Tu as atteint la vague ' + jeu.vagues.numero, width / 2, height / 2 + 20 * u);
    text('Appuie sur R pour rejouer', width / 2, height / 2 + 54 * u);
    fill(jeu.nouveauRecord ? color(255, 215, 80) : 190);
    text(jeu.nouveauRecord ? 'NOUVEAU RECORD !' : 'Record : vague ' + jeu.record, width / 2, height / 2 + 88 * u);
  }
}
