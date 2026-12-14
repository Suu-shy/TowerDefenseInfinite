// Classe MÈRE : tout ce qui vit sur le canvas (base, tourelles, ennemis, projectiles).
export default class Entite {
  #actif = true; // [POO] Champ privé : seule detruire() peut le modifier

  constructor(x, y, vx, vy, rayon) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.rayon = rayon;
  }

  // [POO] Getter : lecture seule de l'état de vie
  get estMort() {
    return !this.#actif;
  }

  detruire() {
    this.#actif = false;
  }

  deplacer() {
    this.x += this.vx;
    this.y += this.vy;
  }

  mettreAJour() {
    this.deplacer();
  }

  // Redéfinie par chaque classe fille (polymorphisme)
  afficher() {}
}
