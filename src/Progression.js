// Progression du joueur, sauvegardée dans le navigateur (localStorage).
//   - Mode Histoire : Mondes 1 à 3. On retient le monde le plus loin atteint pour pouvoir « continuer ».
//   - Finir le dernier monde de l'Histoire débloque TOUS les autres modes (Infini, Roguelike).

const CLE = 'defendsLaBaseProgression';

export const DERNIER_MONDE_HISTOIRE = 3; // Monde 3 : le Nexus
export const MONDE_INFINI = 4; // numéro du Mode Infini dans MONDES
export const MONDE_ROGUELIKE = 5;

function lire() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE));
    return {
      mondeAtteint: Math.min(DERNIER_MONDE_HISTOIRE, Math.max(1, Number(brut?.mondeAtteint) || 1)),
      histoireTerminee: Boolean(brut?.histoireTerminee),
    };
  } catch {
    return { mondeAtteint: 1, histoireTerminee: false };
  }
}

class GestionProgression {
  #donnees = lire();
  #deblocageTest = false; // touche U dans le menu : tout débloquer pour tester (non sauvegardé)
  vientDeDebloquer = false; // vrai juste après avoir fini l'Histoire : le menu l'annonce

  get mondeAtteint() {
    return this.#donnees.mondeAtteint;
  }

  get histoireTerminee() {
    return this.#donnees.histoireTerminee;
  }

  // Les modes autres que l'Histoire sont-ils jouables ?
  get toutDebloque() {
    return this.#donnees.histoireTerminee || this.#deblocageTest;
  }

  // Monde où le mode Histoire reprend (retour au Monde 1 si l'Histoire est déjà finie)
  get mondeReprise() {
    return this.#donnees.histoireTerminee ? 1 : this.#donnees.mondeAtteint;
  }

  atteindreMonde(monde) {
    if (monde > DERNIER_MONDE_HISTOIRE || monde <= this.#donnees.mondeAtteint) return;
    this.#donnees.mondeAtteint = monde;
    this.#sauver();
  }

  // Appelé quand un monde de l'Histoire est gagné
  victoireMonde(monde) {
    if (monde > DERNIER_MONDE_HISTOIRE) return; // le Mode Infini n'a pas de victoire
    if (monde < DERNIER_MONDE_HISTOIRE) {
      this.atteindreMonde(monde + 1);
      return;
    }
    if (!this.#donnees.histoireTerminee) this.vientDeDebloquer = true;
    this.#donnees.histoireTerminee = true;
    this.#sauver();
  }

  basculerDeblocageTest() {
    this.#deblocageTest = !this.#deblocageTest;
  }

  #sauver() {
    try {
      localStorage.setItem(CLE, JSON.stringify(this.#donnees));
    } catch {}
  }
}

export default new GestionProgression();
