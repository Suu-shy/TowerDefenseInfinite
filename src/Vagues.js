import Ennemi1 from './Ennemi1.js';
import Ennemi2 from './Ennemi2.js';
import Ennemi3 from './Ennemi3.js';
import Boss from './Boss.js';

const COMPTE_A_REBOURS = 300; // frames (= 5 s à vitesse x1) entre la dernière mort et la vague suivante
const DERNIERE_VAGUE_JOUABLE = 50; // après c'est l'anarchie

// Gère le numéro de vague et décide quel ennemi apparaît (et quand).
// Une vague n'est terminée que lorsqu'il ne reste plus AUCUN ennemi (ni à venir, ni sur le terrain).
export default class Vagues {
  #numero = 0; // [POO] Numéro de vague privé (0 = préparation)
  #aFaireApparaitre = 0;
  #bossRestants = 0;
  #compteur = 0;

  get numero() {
    return this.#numero;
  }

  // Ennemis de la vague qui n'ont pas encore été créés
  get restants() {
    return this.#aFaireApparaitre + this.#bossRestants;
  }

  get estVagueBoss() {
    return this.#numero > 0 && this.#numero % 5 === 0;
  }

  get estAnarchie() {
    return this.#numero > DERNIERE_VAGUE_JOUABLE;
  }

  get secondesAvantVague() {
    return Math.max(0, Math.ceil((COMPTE_A_REBOURS - this.#compteur) / 60));
  }

  // Multiplicateur de vie des ennemis : monte doucement, puis explose après la dernière vague jouable
  get facteurVie() {
    const n = this.#numero;
    return 1 + 0.12 * (n - 1) + 0.0055 * (n - 1) ** 2 + 0.8 * Math.max(0, n - DERNIERE_VAGUE_JOUABLE);
  }

  // Frames entre deux apparitions : de plus en plus serré, quasi continu pendant l'anarchie
  get delaiApparition() {
    const n = this.#numero;
    if (n <= DERNIERE_VAGUE_JOUABLE) return Math.max(14, Math.round(50 - 1.8 * n));
    return Math.max(2, 14 - 4 * (n - DERNIERE_VAGUE_JOUABLE));
  }

  get probaEnnemi2() {
    return Math.min(0.5, 0.05 * (this.#numero - 1));
  }

  // Éclaireurs : à partir de la vague 6, jusqu'à 30 % des ennemis
  get probaEnnemi3() {
    return this.#numero < 6 ? 0 : Math.min(0.3, 0.04 * (this.#numero - 5));
  }

  // Appelée à chaque frame ; `ennemisSurTerrain` = ennemis encore vivants à l'écran.
  // Renvoie la CLASSE d'ennemi à créer, ou null.
  prochainEnnemi(ennemisSurTerrain) {
    if (this.restants === 0) {
      // Tout est apparu : le compte à rebours ne démarre qu'une fois le terrain vide
      this.#compteur = ennemisSurTerrain === 0 ? this.#compteur + 1 : 0;
      if (this.#compteur >= COMPTE_A_REBOURS) this.#lancerVague();
      return null;
    }
    this.#compteur++;
    if (this.#compteur < this.delaiApparition) return null;
    this.#compteur = 0;
    if (this.#bossRestants > 0) {
      this.#bossRestants--;
      return Boss;
    }
    this.#aFaireApparaitre--;
    const tirage = Math.random();
    if (tirage < this.probaEnnemi3) return Ennemi3;
    return tirage < this.probaEnnemi3 + this.probaEnnemi2 ? Ennemi2 : Ennemi1;
  }

  // Test : annule les ennemis de la vague qui ne sont pas encore apparus
  abandonnerVague() {
    this.#aFaireApparaitre = 0;
    this.#bossRestants = 0;
    this.#compteur = 0;
  }

  #lancerVague() {
    this.#numero++;
    this.#compteur = 0;
    const n = this.#numero;
    const base = Math.round(6 + 1.8 * n);
    this.#aFaireApparaitre =
      n <= DERNIERE_VAGUE_JOUABLE ? base : Math.round(base * (1 + 0.5 * (n - DERNIERE_VAGUE_JOUABLE)));
    if (n % 5 !== 0) {
      this.#bossRestants = 0;
    } else {
      this.#bossRestants = n <= DERNIERE_VAGUE_JOUABLE ? 1 : n / 5; // plusieurs boss pendant l'anarchie
    }
  }
}
