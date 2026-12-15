// Niveaux de qualité pour les ordinateurs moins puissants. Purement visuel / sonore : le gameplay ne change JAMAIS.
//   ÉLEVÉ : tout le décor, animations, ombres et lueurs, toutes les particules, résolution native de l'écran
//   MOYEN : moitié moins de petits détails, pas de lueurs ni d'ombres, moitié moins de particules, résolution x1
//   BAS   : gros éléments de décor seulement, rien d'animé, très peu de particules, moins de sons simultanés
//   AUTO  : démarre haut et BAISSE tout seul d'un cran si le jeu passe sous ~40 images/s (ne remonte jamais)

const CLE = 'defendsLaBaseQualite';
const MODES = ['AUTO', 'ELEVE', 'MOYEN', 'BAS']; // ordre de la touche G
const NOMS = { AUTO: 'AUTO', ELEVE: 'ÉLEVÉ', MOYEN: 'MOYEN', BAS: 'BAS' };
const ORDRE_BAISSE = ['ELEVE', 'MOYEN', 'BAS'];

const NIVEAUX = {
  ELEVE: { decorRangMin: 0, decorDensite: 1, animations: true, effets: true, particules: 1, voix: 40, densitePixels: 0 }, // 0 = résolution native
  MOYEN: { decorRangMin: 0, decorDensite: 0.45, animations: true, effets: false, particules: 0.5, voix: 24, densitePixels: 1 },
  BAS: { decorRangMin: 2, decorDensite: 0.7, animations: false, effets: false, particules: 0.2, voix: 10, densitePixels: 1 },
};

const SEUIL_MS = 25; // temps moyen par image au-delà duquel on baisse (≈ moins de 40 images/s)
const IMAGES_MESURE = 90; // taille de la fenêtre de mesure
const IMAGES_PAUSE = 90; // après un changement : on laisse le temps au jeu de se stabiliser

function lireMode() {
  try {
    const v = localStorage.getItem(CLE);
    if (MODES.includes(v)) return v;
  } catch {}
  return 'AUTO';
}

class GestionQualite {
  #mode = lireMode();
  #auto = (navigator.hardwareConcurrency ?? 8) <= 4 ? 'MOYEN' : 'ELEVE'; // petit processeur : on démarre au milieu
  #somme = 0;
  #images = 0;
  #pause = IMAGES_PAUSE;
  #annonce = null; // { texte, fin }
  surChangement = () => {}; // rappelé quand le niveau EFFECTIF change (sketch.js y règle la résolution)

  get mode() {
    return this.#mode;
  }

  // Clé du niveau réellement appliqué (en AUTO : celui que la mesure a retenu)
  get cle() {
    return this.#mode === 'AUTO' ? this.#auto : this.#mode;
  }

  get niveau() {
    return NIVEAUX[this.cle];
  }

  get libelle() {
    return this.#mode === 'AUTO' ? 'Auto: ' + NOMS[this.#auto] : 'Qualité: ' + NOMS[this.#mode];
  }

  // Résolution du canvas : 0 dans le catalogue = résolution native de l'écran
  get densitePixels() {
    return this.niveau.densitePixels || window.devicePixelRatio || 1;
  }

  // Message court affiché quelques secondes par l'interface (null si rien)
  get annonce() {
    return this.#annonce && performance.now() < this.#annonce.fin ? this.#annonce.texte : null;
  }

  // Touche G / bouton : AUTO -> ÉLEVÉ -> MOYEN -> BAS -> AUTO
  cycler() {
    const avant = this.cle;
    this.#mode = MODES[(MODES.indexOf(this.#mode) + 1) % MODES.length];
    try {
      localStorage.setItem(CLE, this.#mode);
    } catch {}
    this.#raz();
    this.#annoncer('Qualité : ' + (this.#mode === 'AUTO' ? 'AUTO (' + NOMS[this.#auto] + ')' : NOMS[this.#mode]));
    if (this.cle !== avant) this.surChangement();
  }

  // Nombre de particules à créer pour un effet prévu à `n` particules
  particules(n) {
    return Math.max(1, Math.round(n * this.niveau.particules));
  }

  // À appeler à CHAQUE image avec le temps écoulé depuis la précédente.
  // `fiable` = false quand la mesure serait faussée (jeu accéléré x2..x50, onglet masqué...).
  mesurer(dureeMs, fiable) {
    if (this.#mode !== 'AUTO' || this.#auto === 'BAS') return;
    if (!fiable || dureeMs > 250) {
      this.#raz(false); // image exceptionnelle (changement d'onglet...) : on ignore
      return;
    }
    if (this.#pause > 0) {
      this.#pause--;
      return;
    }
    this.#somme += dureeMs;
    if (++this.#images < IMAGES_MESURE) return;
    const moyenne = this.#somme / this.#images;
    this.#raz();
    if (moyenne <= SEUIL_MS) return;
    this.#auto = ORDRE_BAISSE[ORDRE_BAISSE.indexOf(this.#auto) + 1];
    this.#annoncer('Jeu lent : qualité réduite (' + NOMS[this.#auto] + ')');
    this.surChangement();
  }

  #raz(avecPause = true) {
    this.#somme = 0;
    this.#images = 0;
    if (avecPause) this.#pause = IMAGES_PAUSE;
  }

  #annoncer(texte) {
    this.#annonce = { texte, fin: performance.now() + 3000 };
  }
}

export default new GestionQualite();
