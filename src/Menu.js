import Progression, { DERNIER_MONDE_HISTOIRE, MONDE_INFINI } from './Progression.js';
import Qualite from './Qualite.js';
import Son from './Son.js';
import { lireNemesis } from './Roguelike.js';
import Rendu3D from './Rendu3D.js';

// Menu principal : Histoire, Infini et Roguelike (à venir).
// L'Histoire est toujours jouable ; les autres modes se débloquent en finissant l'Histoire.

const MODES_MENU = [
  { id: 'histoire', titre: 'HISTOIRE', couleur: [120, 230, 150], disponible: true, verrouillable: false },
  { id: 'infini', titre: 'INFINI', couleur: [190, 140, 255], disponible: true, verrouillable: true },
  { id: 'roguelike', titre: 'ROGUELIKE', couleur: [255, 150, 90], disponible: true, verrouillable: true },
];

function lireRecordInfini() {
  try {
    return Number(localStorage.getItem('defendsLaBaseRecord' + MONDE_INFINI)) || 0;
  } catch {
    return 0;
  }
}

export default class Menu {
  #selection = 0;
  #message = null; // { texte, fin } : petit message quand on clique sur un mode indisponible
  #etoiles = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.5, p: Math.random() * 6.28 }));
  #rects = []; // zones cliquables des cartes, recalculées à chaque affichage
  surChoix = () => {}; // rappelé avec 'histoire' | 'infini' | 'roguelike'

  constructor(surChoix) {
    if (surChoix) this.surChoix = surChoix;
    if (Progression.vientDeDebloquer) {
      this.#selection = 1; // on met en avant le mode Infini fraîchement débloqué
      Son.jouer('deblocage');
    }
  }

  #verrouille(mode) {
    return mode.verrouillable && !Progression.toutDebloque;
  }

  // Description de la carte : lignes courtes (la police est large) + pied de carte
  #contenu(mode) {
    if (mode.id === 'histoire') {
      const fini = Progression.histoireTerminee;
      return {
        lignes: ['Défends la base à', 'travers 3 mondes :', 'la Plaine, le Volcan', 'et le Nexus.'],
        info: fini ? 'HISTOIRE TERMINÉE' : 'Monde ' + Progression.mondeAtteint + ' / ' + DERNIER_MONDE_HISTOIRE,
        bouton: fini ? 'REJOUER' : Progression.mondeAtteint > 1 ? 'CONTINUER' : 'JOUER',
      };
    }
    if (this.#verrouille(mode)) {
      return { lignes: ['Termine le mode', 'Histoire pour', 'débloquer ce mode.'], info: 'VERROUILLÉ', bouton: '' };
    }
    if (mode.id === 'infini') {
      const record = lireRecordInfini();
      return {
        lignes: ['Aucune vague finale.', 'Toutes les tourelles,', 'le Nexus, mutateurs', 'et méga-boss.'],
        info: record > 0 ? 'Record : vague ' + record : 'Aucun record',
        bouton: 'JOUER',
      };
    }
    const nemesis = lireNemesis();
    return {
      lignes: ['Les Serments :', 'chaque don a son', 'prix, et ton tueur', 'se souvient de toi.'],
      info: nemesis ? 'Némésis en attente' : 'Aucune Némésis',
      bouton: 'JOUER',
    };
  }

  #choisir(index) {
    if (index === this.#selection) return;
    this.#selection = index;
    Son.jouer('survol');
  }

  #activer(index) {
    const mode = MODES_MENU[index];
    if (this.#verrouille(mode)) {
      this.#message = { texte: 'Termine d\'abord le mode Histoire !', fin: frameCount + 150 };
      Son.jouer('clic');
      return;
    }
    if (!mode.disponible) {
      this.#message = { texte: 'Ce mode arrive bientôt.', fin: frameCount + 150 };
      Son.jouer('clic');
      return;
    }
    Son.jouer('clic');
    Progression.vientDeDebloquer = false;
    this.surChoix(mode.id);
  }

  appuyerTouche(touche) {
    const minuscule = touche.toLowerCase();
    const n = MODES_MENU.length;
    if (touche === 'ArrowRight' || touche === 'ArrowDown') this.#choisir((this.#selection + 1) % n);
    else if (touche === 'ArrowLeft' || touche === 'ArrowUp') this.#choisir((this.#selection + n - 1) % n);
    else if (touche === 'Enter' || touche === ' ') this.#activer(this.#selection);
    else if (touche >= '1' && touche <= String(n)) this.#activer(Number(touche) - 1);
    else if (touche === 'Tab') Rendu3D.basculer(); // rendu 2D <-> 3D
    else if (minuscule === 'u') Progression.basculerDeblocageTest(); // test : tout débloquer (non sauvegardé)
  }

  cliquer() {
    const i = this.#rects.findIndex((r) => mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h);
    if (i !== -1) {
      this.#selection = i;
      this.#activer(i);
    }
  }

  afficher() {
    const u = Math.min(width / 1000, height / 700);
    background(16, 18, 34);
    this.#afficherEtoiles();

    noStroke();
    textAlign(CENTER, CENTER);
    fill(255, 215, 80);
    textSize(34 * u);
    text('DÉFENDS LA BASE !', width / 2, height * 0.5 - 285 * u);

    // Annonce juste après avoir fini l'Histoire
    if (Progression.vientDeDebloquer) {
      fill(120, 230, 150, 170 + 85 * Math.sin(frameCount * 0.1));
      textSize(13 * u);
      text('HISTOIRE TERMINÉE : NOUVEAUX MODES DÉBLOQUÉS !', width / 2, height * 0.5 - 235 * u);
    }

    // Cartes : trois colonnes (ou empilées si l'écran est étroit)
    const etroit = width < 760 * u + 40;
    const lc = (etroit ? 420 : 290) * u;
    const hc = (etroit ? 190 : 340) * u;
    const ecart = 26 * u;
    const n = MODES_MENU.length;
    const totalL = etroit ? lc : n * lc + (n - 1) * ecart;
    const totalH = etroit ? n * hc + (n - 1) * ecart : hc;
    const x0 = (width - totalL) / 2;
    const y0 = height / 2 - totalH / 2 + (etroit ? 40 : 30) * u;
    this.#rects = [];

    MODES_MENU.forEach((mode, i) => {
      const x = etroit ? x0 : x0 + i * (lc + ecart);
      const y = etroit ? y0 + i * (hc + ecart) : y0;
      this.#rects.push({ x, y, w: lc, h: hc });
      if (mouseX >= x && mouseX <= x + lc && mouseY >= y && mouseY <= y + hc && (pmouseX !== mouseX || pmouseY !== mouseY)) this.#choisir(i);
      this.#afficherCarte(mode, x, y, lc, hc, u, i === this.#selection);
    });

    // Message temporaire + aide
    textAlign(CENTER, CENTER);
    if (this.#message && frameCount < this.#message.fin) {
      fill(255, 120, 110);
      textSize(12 * u);
      text(this.#message.texte, width / 2, height - 74 * u);
    }
    fill(255, 255, 255, 140);
    textSize(9 * u);
    text('Clic ou flèches + Entrée   |   M : son   |   G : ' + Qualite.libelle, width / 2, height - 40 * u);
    fill(255, 255, 255, 110);
    textSize(8 * u);
    text('Tab : rendu ' + Rendu3D.libelle + (Progression.toutDebloque && !Progression.histoireTerminee ? '   |   test : tout est débloqué' : ''), width / 2, height - 22 * u);
  }

  #afficherCarte(mode, x, y, l, h, u, choisie) {
    const verrou = this.#verrouille(mode);
    const contenu = this.#contenu(mode);
    const [r, g, b] = mode.couleur;
    const a = verrou || !mode.disponible ? 0.45 : 1;

    // Fond + cadre (plus lumineux quand la carte est sélectionnée)
    noStroke();
    fill(26, 28, 52, 235);
    rect(x, y, l, h, 8 * u);
    noFill();
    stroke(r, g, b, (choisie ? 255 : 110) * a);
    strokeWeight((choisie ? 4 : 2) * u);
    rect(x, y, l, h, 8 * u);
    noStroke();

    textAlign(CENTER, CENTER);
    fill(r, g, b, 255 * a);
    textSize(20 * u);
    text(mode.titre, x + l / 2, y + 36 * u);

    if (verrou) this.#dessinerCadenas(x + l / 2, y + 92 * u, u);

    fill(225, 225, 225, 255 * a);
    textSize(9 * u);
    const y1 = verrou ? y + 146 * u : y + 84 * u;
    contenu.lignes.forEach((ligne, k) => text(ligne, x + l / 2, y1 + k * 18 * u));

    fill(r, g, b, 255 * a);
    textSize(9 * u);
    text(contenu.info, x + l / 2, y + h - 74 * u);

    if (contenu.bouton) {
      const bl = 170 * u;
      const bh = 34 * u;
      const bx = x + l / 2 - bl / 2;
      const by = y + h - 24 * u - bh;
      fill(r, g, b, choisie ? 255 : 150);
      rect(bx, by, bl, bh, 5 * u);
      fill(16, 18, 34);
      textSize(11 * u);
      text(contenu.bouton, x + l / 2, by + bh / 2 + 1);
    }
  }

  #dessinerCadenas(cx, cy, u) {
    noFill();
    stroke(200, 200, 210, 150);
    strokeWeight(4 * u);
    arc(cx, cy - 8 * u, 24 * u, 28 * u, Math.PI, 0);
    noStroke();
    fill(200, 200, 210, 150);
    rect(cx - 17 * u, cy - 8 * u, 34 * u, 26 * u, 4 * u);
    fill(26, 28, 52);
    circle(cx, cy + 3 * u, 6 * u);
  }

  #afficherEtoiles() {
    noStroke();
    const anime = Qualite.niveau.animations;
    for (const e of this.#etoiles) {
      const eclat = anime ? 90 + 80 * Math.sin(frameCount * 0.03 + e.p) : 120;
      fill(255, 255, 255, eclat);
      circle(e.x * width, e.y * height, e.r * 2);
    }
  }
}
