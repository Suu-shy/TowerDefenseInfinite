const COMPTE_A_REBOURS = 300; // frames (= 5 s à vitesse x1) entre la dernière mort et la vague suivante

// Gère le numéro de vague et décide quel ennemi apparaît (et quand).
// Les chiffres (nombre, vie, rythme, types, boss, dernière vague) viennent du PROFIL du monde (voir Mondes.js).
// Une vague n'est terminée que lorsqu'il ne reste plus AUCUN ennemi (ni à venir, ni sur le terrain).
export default class Vagues {
  #profil;
  #numero = 0; // [POO] Numéro de vague privé (0 = préparation)
  #aFaireApparaitre = 0;
  #bossRestants = 0;
  #classeBoss = null;
  #compteur = 0;
  #mutateur = null; // Mode Infini : modificateur de la vague en cours (ou null)

  multNombre = 1; // Roguelike : les serments gonflent les vagues

  constructor(profil) {
    this.#profil = profil;
  }

  get numero() {
    return this.#numero;
  }

  get derniere() {
    return this.#profil.derniere;
  }

  // Dernière vague du monde : quand elle est vidée, le monde est terminé
  get estVagueFinale() {
    return this.#numero === this.#profil.derniere;
  }

  // Mode Infini : { nom, desc, nombre, vie, delai, vitesse, armure, argent } ou null
  get modificateur() {
    return this.#mutateur;
  }

  // Ennemis de la vague qui n'ont pas encore été créés
  get restants() {
    return this.#aFaireApparaitre + this.#bossRestants;
  }

  get estVagueBoss() {
    return this.#numero > 0 && this.#profil.boss(this.#numero) !== null;
  }

  get secondesAvantVague() {
    return Math.max(0, Math.ceil((COMPTE_A_REBOURS - this.#compteur) / 60));
  }

  // Multiplicateur de vie des ennemis (sert aussi à leur récompense)
  get facteurVie() {
    return this.#profil.facteurVie(Math.max(1, this.#numero)) * (this.#mutateur?.vie ?? 1);
  }

  // Frames entre deux apparitions : de plus en plus serré
  get delaiApparition() {
    return Math.max(8, Math.round(this.#profil.delai(Math.max(1, this.#numero)) * (this.#mutateur?.delai ?? 1)));
  }

  // Appelée à chaque frame ; `ennemisSurTerrain` = ennemis encore vivants à l'écran.
  // Renvoie la CLASSE d'ennemi à créer, ou null.
  prochainEnnemi(ennemisSurTerrain) {
    if (this.restants === 0) {
      if (this.estVagueFinale) return null; // plus de vague après la dernière : c'est la victoire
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
      return this.#classeBoss;
    }
    this.#aFaireApparaitre--;
    return this.#profil.ennemi(this.#numero, Math.random());
  }

  // Entre deux vagues (rien à faire apparaître, pas après la finale) : on peut ne pas attendre
  get peutAnticiper() {
    return this.restants === 0 && !this.estVagueFinale && this.#compteur < COMPTE_A_REBOURS - 1;
  }

  // La vague partira à la prochaine frame (si le terrain est vide)
  anticiper() {
    if (this.peutAnticiper) this.#compteur = COMPTE_A_REBOURS - 1;
  }

  // Test : annule les ennemis de la vague qui ne sont pas encore apparus
  abandonnerVague() {
    this.#aFaireApparaitre = 0;
    this.#bossRestants = 0;
    this.#compteur = 0;
  }

  // Test : la prochaine vague lancée sera la vague finale
  preparerVagueFinale() {
    if (!Number.isFinite(this.#profil.derniere)) return; // Mode Infini : pas de vague finale
    this.abandonnerVague();
    this.#numero = this.#profil.derniere - 1;
    this.#compteur = COMPTE_A_REBOURS - 1;
  }

  #lancerVague() {
    this.#numero++;
    this.#compteur = 0;
    this.#mutateur = this.#profil.modificateur?.(this.#numero) ?? null;
    this.#aFaireApparaitre = Math.round(this.#profil.nombre(this.#numero) * (this.#mutateur?.nombre ?? 1) * this.multNombre);
    const boss = this.#profil.boss(this.#numero);
    this.#bossRestants = boss ? boss.nombre : 0;
    this.#classeBoss = boss ? boss.classe : null;
  }
}
