// Mode Roguelike : LES SERMENTS.
//   1. Après chaque vague, trois serments : un DON tout de suite, contre un PRIX qui dure toute la partie.
//   2. NÉMÉSIS : l'ennemi qui détruit la base reçoit un nom et revient à la vague 7 de la partie suivante.
//   3. TESTAMENT : à la fin d'une partie, on lègue un de ses dons (sans son prix) à la suivante.
// Ce fichier contient les règles et les écrans du mode ; Jeu.js ne fait que les appeler.
import Base from './Base.js';
import Emplacement from './Emplacement.js';
import Particule from './Particule.js';
import TourelleCanon from './TourelleCanon.js';
import TourelleSniper from './TourelleSniper.js';
import TourelleRafale from './TourelleRafale.js';
import TourelleFoudre from './TourelleFoudre.js';
import TourelleNova from './TourelleNova.js';
import TourelleBraise from './TourelleBraise.js';
import TourelleMortier from './TourelleMortier.js';
import TourelleCryo from './TourelleCryo.js';
import Tourelle from './Tourelle.js';
import Ennemi1 from './Ennemi1.js';
import Ennemi2 from './Ennemi2.js';
import Ennemi3 from './Ennemi3.js';
import Ennemi4 from './Ennemi4.js';
import Boss from './Boss.js';
import Titan from './Titan.js';
import { Rampant, Colosse, Golem, CoeurVolcan } from './EnnemisMonde2.js';
import { Glitch, Bloc, Essaim, Gardien, Architecte } from './EnnemisMonde3.js';
import { Regenerant, Fantome } from './EnnemisMonde4.js';
import Son from './Son.js';
import { panneau, titre } from './Art.js';

export const VAGUE_NEMESIS = 7;
const DELAI_CHOIX = 30; // frames : évite de signer par accident en finissant de cliquer sur le terrain
const CLE_NEMESIS = 'defendsLaBaseNemesis';
const CLE_TESTAMENT = 'defendsLaBaseTestament';

// Ennemis qui peuvent devenir Némésis (clé = nom de classe, sauvegardé)
const ESPECES = { Ennemi1, Ennemi2, Ennemi3, Ennemi4, Rampant, Colosse, Glitch, Bloc, Essaim, Regenerant, Fantome, Boss, Golem, Gardien, Titan, CoeurVolcan, Architecte };
const NOMS = ['Grok le Patient', 'Morra la Tenace', 'Vex le Rancunier', 'Ysolde la Vorace', 'Ferro l\'Increvable', 'Nox la Silencieuse', 'Kell le Moqueur', 'Brume l\'Obstinée'];

const ARSENAL = { Canon: TourelleCanon, Sniper: TourelleSniper, Rafale: TourelleRafale, Braise: TourelleBraise, Mortier: TourelleMortier, Foudre: TourelleFoudre, Cryo: TourelleCryo, Nova: TourelleNova };
const DEPART_SOLIDE = ['Canon', 'Rafale', 'Braise']; // au moins une tourelle pas chère au départ
const DEPART_APPUI = ['Sniper', 'Mortier', 'Foudre'];

const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

function lire(cle) {
  try {
    return JSON.parse(localStorage.getItem(cle));
  } catch {
    return null;
  }
}

function ecrire(cle, valeur) {
  try {
    if (valeur === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {}
}

export function lireNemesis() {
  const n = lire(CLE_NEMESIS);
  return n && ESPECES[n.espece] ? n : null;
}

// ---------- Les dons (rang 1 = modeste, rang 2 = fort). `legs` : peut être transmis par testament ----------
const DONS = [
  { id: 'degats', rang: 1, legs: true, nom: 'Lames affûtées', desc: () => 'Dégâts des tourelles +25 %', agir: (j, r) => (r.mods.degats *= 1.25) },
  { id: 'cadence', rang: 1, legs: true, nom: 'Mécanique huilée', desc: () => 'Cadence des tourelles +20 %', agir: (j, r) => (r.mods.cadence *= 1.2) },
  { id: 'portee', rang: 1, legs: true, nom: 'Longue-vue', desc: () => 'Portée des tourelles +15 %', agir: (j, r) => r.changerPortee(1.15) },
  { id: 'rabais', rang: 1, legs: true, nom: 'Ami forgeron', desc: () => 'Achat de tourelles -20 %', agir: (j, r) => (r.mods.cout *= 0.8) },
  { id: 'butin', rang: 1, legs: true, nom: 'Poches profondes', desc: () => 'Argent des ennemis +25 %', agir: (j, r) => (r.mods.gain *= 1.25) },
  { id: 'murs', rang: 1, legs: true, nom: 'Murs épais', desc: () => '+40 PV max (et 40 PV rendus)', agir: (j) => j.base.fortifier(40) },
  { id: 'soin', rang: 1, nom: 'Sève', desc: () => 'La base retrouve tous ses PV', possible: (j) => j.base.pv < j.base.pvMax * 0.8, agir: (j) => j.base.soigner(j.base.pvMax) },
  { id: 'tresor', rang: 1, nom: 'Coffre enterré', desc: (j) => '+' + (120 + 25 * j.vagues.numero) + ' $ immédiatement', agir: (j) => j.gagner(120 + 25 * j.vagues.numero) },
  { id: 'arsenal', rang: 2, legs: true, nom: 'Arsenal', desc: (j, r) => 'Nouvelle tourelle : ' + r.prochaine, possible: (j, r) => r.prochaine !== null, agir: (j, r) => r.debloquer(r.prochaine) },
  { id: 'forteresse', rang: 2, legs: true, nom: 'Forteresse', desc: (j) => 'Base améliorée : ' + j.base.descriptionAmelioration, possible: (j) => !j.base.estAuMax, agir: (j) => j.base.ameliorer() },
  { id: 'braises', rang: 2, legs: true, nom: 'Serment de feu', desc: () => 'Tous les projectiles enflamment', possible: (j, r) => r.mods.brule === 0, agir: (j, r) => (r.mods.brule = 0.25) },
  { id: 'givre', rang: 2, legs: true, nom: 'Serment d\'hiver', desc: () => 'Tous les projectiles ralentissent', possible: (j, r) => !r.mods.givre, agir: (j, r) => (r.mods.givre = true) },
  { id: 'anneau', rang: 2, legs: true, nom: 'Nouveau cercle', desc: () => '+12 emplacements autour de la base', possible: (j, r) => r.anneaux < 2, agir: (j, r) => r.ajouterAnneau() },
  { id: 'banque', rang: 2, legs: true, nom: 'Usurier', desc: () => '+8 % de ton argent par vague (max 150)', possible: (j, r) => r.mods.interets === 0, agir: (j, r) => (r.mods.interets = 0.08) },
];

// ---------- Les prix, du même rang que le don qu'ils accompagnent ----------
const PRIX = [
  { rang: 1, desc: 'Ennemis : PV +12 %', agir: (j, r) => (r.mods.vie *= 1.12) },
  { rang: 1, desc: 'Ennemis : vitesse +8 %', agir: (j, r) => (r.mods.vitesse *= 1.08) },
  { rang: 1, desc: 'Ennemis : nombre +12 %', agir: (j, r) => (r.mods.nombre *= 1.12) },
  { rang: 1, desc: 'Ennemis : armure +1', agir: (j, r) => (r.mods.armure += 1) },
  { rang: 1, desc: 'Achat de tourelles +12 %', agir: (j, r) => (r.mods.cout *= 1.12) },
  { rang: 1, desc: 'La base perd 12 PV max', possible: (j) => j.base.pvMax > 40, agir: (j) => j.base.fortifier(-12) },
  { rang: 2, desc: 'Ennemis : PV +25 %', agir: (j, r) => (r.mods.vie *= 1.25) },
  { rang: 2, desc: 'Ennemis : vitesse +16 %', agir: (j, r) => (r.mods.vitesse *= 1.16) },
  { rang: 2, desc: 'Ennemis : nombre +25 %', agir: (j, r) => (r.mods.nombre *= 1.25) },
  { rang: 2, desc: 'Ennemis : armure +3', agir: (j, r) => (r.mods.armure += 3) },
  { rang: 2, desc: 'Tu perds tout ton argent', possible: (j) => j.argent >= 100, agir: (j) => j.gagner(-j.argent) },
  { rang: 2, desc: 'La base perd 30 PV max', possible: (j) => j.base.pvMax > 70, agir: (j) => j.base.fortifier(-30) },
];

export default class Roguelike {
  mods = { degats: 1, cadence: 1, cout: 1, gain: 1, vie: 1, vitesse: 1, nombre: 1, armure: 0, brule: 0, givre: false, interets: 0, portee: 1 };
  anneaux = 0; // anneaux ajoutés par « Nouveau cercle »
  offres = []; // [{ don, prix }] proposés (prix null = don gratuit, après une Némésis vaincue)
  acquis = []; // identifiants des dons obtenus (pour le testament)
  legsProposes = [];
  legsChoisi = null;
  prochaine = null; // prochaine tourelle offerte par « Arsenal »
  nemesis = lireNemesis();
  geant = null; // la Némésis présente sur le terrain
  #ouvertDepuis = 0;
  #jeu;

  constructor(jeu) {
    this.#jeu = jeu;
  }

  // Appelé une fois le Jeu construit : deux tourelles au hasard, puis le testament reçu
  commencer() {
    const j = this.#jeu;
    this.debloquer(hasard(DEPART_SOLIDE));
    this.debloquer(hasard(DEPART_APPUI));
    const don = DONS.find((d) => d.id === lire(CLE_TESTAMENT));
    this.herite = null;
    if (don && (!don.possible || don.possible(j, this))) {
      this.herite = don.nom;
      don.agir(j, this);
    }
  }

  // ---------- Tourelles et effets sur elles ----------
  preparer(tourelle) {
    tourelle.bonus = this.mods;
    tourelle.portee *= this.mods.portee;
    tourelle.prixZone = 0;
    tourelle.exigeTout = false;
  }

  debloquer(nom) {
    const j = this.#jeu;
    const modele = new ARSENAL[nom](0, 0);
    this.preparer(modele);
    j.catalogue.push(modele);
    j.nouveauType();
    const restantes = Object.keys(ARSENAL).filter((n) => !j.catalogue.some((m) => m.nom === n));
    this.prochaine = restantes.length ? hasard(restantes) : null;
  }

  changerPortee(facteur) {
    this.mods.portee *= facteur;
    for (const m of this.#jeu.catalogue) m.portee *= facteur;
    for (const e of this.#jeu.entites) if (e instanceof Tourelle) e.portee *= facteur;
  }

  ajouterAnneau() {
    const rayon = 285 + 75 * this.anneaux++;
    this.#jeu.config = { ...this.#jeu.config, anneaux: [...this.#jeu.config.anneaux, [rayon, 12]] };
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.25 * this.anneaux) / 12) * Math.PI * 2;
      this.#jeu.emplacements.push(new Emplacement(Math.cos(a) * rayon, Math.sin(a) * rayon, -1));
    }
  }

  // ---------- Serments ----------
  #tirerOffres(gratuit) {
    const j = this.#jeu;
    const libres = DONS.filter((d) => (!d.possible || d.possible(j, this)) && (!gratuit || d.rang === 2));
    const offres = [];
    while (offres.length < 3 && libres.length) {
      // un don fort sur trois en moyenne
      const rang = gratuit ? 2 : Math.random() < 0.33 ? 2 : 1;
      const choix = libres.filter((d) => d.rang === rang);
      const don = hasard(choix.length ? choix : libres);
      libres.splice(libres.indexOf(don), 1);
      const prix = gratuit ? null : hasard(PRIX.filter((p) => p.rang === don.rang && (!p.possible || p.possible(j)) && !offres.some((o) => o.prix === p)));
      offres.push({ don, prix });
    }
    return offres;
  }

  ouvrir(gratuit = false) {
    this.offres = this.#tirerOffres(gratuit);
    this.#ouvertDepuis = frameCount;
    this.#jeu.etat = 'PACTE';
  }

  get pretAChoisir() {
    return frameCount - this.#ouvertDepuis >= DELAI_CHOIX;
  }

  // index = 0, 1, 2 : signer ; -1 : refuser (petite compensation)
  choisir(index) {
    const j = this.#jeu;
    if (j.etat !== 'PACTE' || !this.pretAChoisir) return;
    if (index === -1) {
      j.gagner(25);
    } else {
      const offre = this.offres[index];
      if (!offre) return;
      offre.prix?.agir(j, this);
      offre.don.agir(j, this);
      this.acquis.push(offre.don.id);
    }
    Son.jouer(index === -1 ? 'clic' : 'zone');
    j.terminerPacte();
  }

  // ---------- Némésis ----------
  // Crée le géant à la position donnée (appelé au lancement de la vague 7)
  invoquerNemesis(x, y) {
    if (!this.nemesis) return null;
    const Espece = ESPECES[this.nemesis.espece];
    const temoin = new Espece(x, y, 0, 0, 1, VAGUE_NEMESIS);
    const pv = 3400 * (1 + 0.4 * (this.nemesis.rang - 1)) * this.mods.vie;
    const geant = new Espece(x, y, 0, 0, pv / temoin.pvMax, VAGUE_NEMESIS);
    geant.rayon = Math.max(28, Math.min(54, temoin.rayon * 2.2));
    const allure = 0.55 / Math.hypot(geant.vx, geant.vy);
    geant.vx *= allure;
    geant.vy *= allure;
    geant.degats = 9 + 3 * this.nemesis.rang;
    geant.armure = 2 + this.nemesis.rang;
    geant.recompense = 120 + 60 * this.nemesis.rang;
    this.geant = geant;
    return geant;
  }

  // Vrai une seule fois, quand le géant vient d'être abattu
  nemesisVaincue(ennemi) {
    if (ennemi !== this.geant) return false;
    this.geant = null;
    this.vengee = this.nemesis.nom;
    this.nemesis = null;
    ecrire(CLE_NEMESIS, null);
    return true;
  }

  // La base est tombée sous les coups de `tueur`
  defaite(tueur) {
    if (tueur && tueur === this.geant) this.nemesis = { ...this.nemesis, rang: this.nemesis.rang + 1 };
    else if (!this.nemesis && tueur && ESPECES[tueur.constructor.name]) this.nemesis = { espece: tueur.constructor.name, nom: hasard(NOMS), rang: 1 };
    ecrire(CLE_NEMESIS, this.nemesis);
    this.terminer();
  }

  // ---------- Testament ----------
  terminer() {
    const uniques = [...new Set(this.acquis)].filter((id) => DONS.find((d) => d.id === id).legs);
    this.legsProposes = [];
    while (this.legsProposes.length < 3 && uniques.length) this.legsProposes.push(...uniques.splice(Math.floor(Math.random() * uniques.length), 1));
    this.#ouvertDepuis = frameCount;
  }

  leguer(index) {
    const id = this.legsProposes[index];
    if (!id || this.legsChoisi || !this.pretAChoisir) return;
    this.legsChoisi = id;
    ecrire(CLE_TESTAMENT, id);
    Son.jouer('elite');
  }

  // ---------- Affichage ----------
  get #u() {
    return Math.min(1.4, width / 1000, height / 700);
  }

  #rects(n, y, h) {
    const u = this.#u;
    const l = 270 * u;
    const ecart = 22 * u;
    const x0 = width / 2 - (n * l + (n - 1) * ecart) / 2;
    return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (l + ecart), y, l, h }));
  }

  get #rectsOffres() {
    return this.#rects(this.offres.length, height / 2 - 130 * this.#u, 250 * this.#u);
  }

  get #rectRefus() {
    const u = this.#u;
    return { x: width / 2 - 170 * u, y: height / 2 + 140 * u, l: 340 * u, h: 36 * u };
  }

  get #rectsLegs() {
    return this.#rects(this.legsProposes.length, height - 150 * this.#u, 86 * this.#u);
  }

  #dans(r) {
    return mouseX >= r.x && mouseX <= r.x + r.l && mouseY >= r.y && mouseY <= r.y + r.h;
  }

  cliquer() {
    if (this.#jeu.etat === 'PACTE') {
      const i = this.#rectsOffres.findIndex((r) => this.#dans(r));
      if (i !== -1) this.choisir(i);
      else if (this.#dans(this.#rectRefus)) this.choisir(-1);
    } else {
      this.leguer(this.#rectsLegs.findIndex((r) => this.#dans(r)));
    }
  }

  // Écrit un texte centré en le coupant à la largeur donnée ; renvoie le y sous la dernière ligne
  #paragraphe(texte, x, y, largeur, interligne) {
    let ligne = '';
    for (const mot of texte.split(' ')) {
      if (ligne && textWidth(ligne + ' ' + mot) > largeur) {
        text(ligne, x, y);
        y += interligne;
        ligne = mot;
      } else ligne = ligne ? ligne + ' ' + mot : mot;
    }
    text(ligne, x, y);
    return y + interligne;
  }

  #carte(r, couleur, survol) {
    const u = this.#u;
    panneau(r.x, r.y - (survol ? 4 * u : 0), r.l, r.h + (survol ? 4 * u : 0), { accent: couleur, rayon: 12 * u, epais: survol ? 4 : 2, alpha: 0.98 });
    noStroke();
  }

  resume() {
    const m = this.mods;
    const p = (v) => (v >= 1 ? '+' : '') + Math.round((v - 1) * 100) + ' %';
    return 'Ennemis : PV ' + p(m.vie) + '  vitesse ' + p(m.vitesse) + '  nombre ' + p(m.nombre) + '  armure +' + m.armure;
  }

  afficherPacte() {
    const u = this.#u;
    const j = this.#jeu;
    const gratuit = this.offres[0]?.prix === null;
    noStroke();
    fill(8, 6, 18, 215);
    rect(0, 0, width, height);
    textAlign(CENTER, CENTER);
    textSize(26 * u);
    titre(gratuit ? (this.vengee ?? 'NÉMÉSIS').toUpperCase() + ' EST TOMBÉE' : 'CHOISIS UN SERMENT', width / 2, height / 2 - 208 * u, [255, 215, 80], 3.5 * u);
    noStroke();
    fill(200);
    textSize(10 * u);
    text(gratuit ? 'Prends ta récompense : aucun prix à payer.' : 'Le don est immédiat. Le prix dure jusqu\'à la fin.', width / 2, height / 2 - 172 * u);
    textSize(8 * u);
    fill(255, 140, 130);
    text(this.resume(), width / 2, height / 2 - 152 * u);

    this.#rectsOffres.forEach((r, i) => {
      const { don, prix } = this.offres[i];
      const couleur = don.rang === 2 ? [255, 190, 70] : [150, 170, 255];
      this.#carte(r, couleur, this.#dans(r));
      const cx = r.x + r.l / 2;
      const large = r.l - 26 * u;
      fill(150);
      textSize(9 * u);
      text('[' + (i + 1) + ']' + (don.rang === 2 ? '  RARE' : ''), cx, r.y + 20 * u);
      fill(...couleur);
      textSize(12 * u);
      this.#paragraphe(don.nom, cx, r.y + 46 * u, large, 18 * u);
      fill(150, 235, 170);
      textSize(9 * u);
      this.#paragraphe(don.desc(j, this), cx, r.y + 90 * u, large, 16 * u);
      stroke(255, 255, 255, 40);
      strokeWeight(1);
      line(r.x + 20 * u, r.y + 158 * u, r.x + r.l - 20 * u, r.y + 158 * u);
      noStroke();
      if (!prix) return;
      fill(180);
      textSize(8 * u);
      text('EN ÉCHANGE', cx, r.y + 176 * u);
      fill(255, 125, 115);
      textSize(9 * u);
      this.#paragraphe(prix.desc, cx, r.y + 200 * u, large, 16 * u);
    });

    const r = this.#rectRefus;
    this.#carte(r, [170, 170, 180], this.#dans(r));
    fill(220);
    textSize(10 * u);
    text('[0] Refuser (+25 $)', r.x + r.l / 2, r.y + r.h / 2);
  }

  // Écran de fin de partie (défaite ou victoire), avec le choix du testament
  afficherFin(victoire) {
    const u = this.#u;
    const j = this.#jeu;
    noStroke();
    fill(8, 6, 18, 232);
    rect(0, 0, width, height);
    textAlign(CENTER, CENTER);
    textSize(30 * u);
    titre(victoire ? 'TOUS SERMENTS TENUS' : 'LA BASE EST TOMBÉE', width / 2, height / 2 - 200 * u, victoire ? [120, 230, 150] : [240, 100, 100], 4 * u);
    noStroke();
    fill(255);
    textSize(12 * u);
    text('Vague ' + j.vagues.numero + ' / ' + j.vagues.derniere + '   |   ' + this.acquis.length + ' serments   |   record : ' + j.record, width / 2, height / 2 - 150 * u);
    if (this.nemesis && !victoire) {
      fill(255, 140, 130);
      textSize(14 * u);
      text(this.nemesis.nom + (this.nemesis.rang > 1 ? ' (rang ' + this.nemesis.rang + ')' : ''), width / 2, height / 2 - 92 * u);
      fill(200);
      textSize(9 * u);
      text('t\'attendra à la vague ' + VAGUE_NEMESIS + ' de ta prochaine partie.', width / 2, height / 2 - 68 * u);
    } else if (this.vengee) {
      fill(255, 215, 80);
      textSize(11 * u);
      text('Tu t\'es vengé de ' + this.vengee + '.', width / 2, height / 2 - 80 * u);
    }
    fill(255, 255, 255, 190);
    textSize(11 * u);
    text(victoire ? 'ENTRÉE : menu   |   R : nouvelle partie' : 'R ou ENTRÉE : nouvelle partie   |   Échap : menu', width / 2, height / 2 - 24 * u);

    if (!this.legsProposes.length) return;
    fill(255, 215, 80);
    textSize(12 * u);
    text(this.legsChoisi ? 'TESTAMENT SCELLÉ' : 'TESTAMENT : lègue un don à ta prochaine partie', width / 2, height - 180 * u);
    this.#rectsLegs.forEach((r, i) => {
      const don = DONS.find((d) => d.id === this.legsProposes[i]);
      const choisi = this.legsChoisi === don.id;
      this.#carte(r, choisi ? [255, 215, 80] : [150, 170, 255], choisi || (!this.legsChoisi && this.#dans(r)));
      fill(this.legsChoisi && !choisi ? 110 : 235);
      textSize(9 * u);
      text('[' + (i + 1) + ']', r.x + r.l / 2, r.y + 22 * u);
      this.#paragraphe(don.nom, r.x + r.l / 2, r.y + 50 * u, r.l - 20 * u, 16 * u);
    });
  }

  // Nom au-dessus du géant (repère du monde)
  afficherNom() {
    const g = this.geant;
    if (!g || g.estMort) return;
    noStroke();
    fill(255, 215, 80);
    textSize(9);
    textAlign(CENTER, CENTER);
    text(this.nemesis.nom, g.x, g.y - g.rayon - 20);
  }
}
