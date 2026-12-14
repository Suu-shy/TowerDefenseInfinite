const DUREE = 420; // frames d'effet (7 s à vitesse x1)
const RECHARGE = 1800; // frames avant de pouvoir la relancer (30 s à vitesse x1)

// Overcharge d'UN type de tourelle : phase active, puis recharge.
// Débloquée par Jeu quand tous les emplacements du type sont occupés.
export default class Surcharge {
  #restant = 0; // [POO] Privés : seules activer() et mettreAJour() les modifient
  #attente = 0;

  get active() {
    return this.#restant > 0;
  }

  get prete() {
    return !this.active && this.#attente === 0;
  }

  // 0 -> 1 : durée restante pendant l'effet, remplissage pendant la recharge
  get progression() {
    return this.active ? this.#restant / DUREE : 1 - this.#attente / RECHARGE;
  }

  activer() {
    if (!this.prete) return;
    this.#restant = DUREE;
  }

  mettreAJour() {
    if (this.#restant > 0) {
      this.#restant--;
      if (this.#restant === 0) this.#attente = RECHARGE;
    } else if (this.#attente > 0) {
      this.#attente--;
    }
  }
}
