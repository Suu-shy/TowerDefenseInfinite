const RAYON_CLIC = 18; // zone cliquable autour du centre de l'emplacement

// Un emplacement prédéfini sur un anneau autour de la base : une seule tourelle peut y être posée.
// `indexType` = index du type de tourelle autorisé (position dans le catalogue de Jeu).
export default class Emplacement {
  #occupe = false; // [POO] Privé : seule occuper() peut le passer à true

  constructor(x, y, indexType) {
    this.x = x;
    this.y = y;
    this.indexType = indexType;
  }

  get occupe() {
    return this.#occupe;
  }

  occuper() {
    this.#occupe = true;
  }

  liberer() {
    this.#occupe = false; // revente d'une tourelle
  }

  // (x, y) = position de la souris dans le monde du jeu
  estSurvole(x, y) {
    return dist(x, y, this.x, this.y) <= RAYON_CLIC;
  }

  // `actif` = type actuellement choisi dans le menu ; `survole` = sous la souris
  afficher(couleur, actif, survole) {
    if (this.#occupe) return;
    const taille = survole ? 20 : 12;
    fill(...couleur, survole ? 90 : actif ? 40 : 0);
    stroke(...couleur, actif ? 230 : 60);
    strokeWeight(actif ? 2 : 1);
    circle(this.x, this.y, taille);
  }
}
