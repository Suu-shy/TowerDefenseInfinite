import Progression, { DERNIER_MONDE_HISTOIRE, MONDE_INFINI } from './Progression.js';
import Qualite from './Qualite.js';
import Son from './Son.js';
import { lireNemesis } from './Roguelike.js';
import Rendu3D from './Rendu3D.js';
import { panneau, bouton, titre, sprite, plat, volume, boite, poly, cercle, ovale, trait, halo, ombre } from './Art.js';
import Ennemi1 from './Ennemi1.js';
import Ennemi2 from './Ennemi2.js';
import Ennemi3 from './Ennemi3.js';
import Boss from './Boss.js';
import { Gardien, Glitch } from './EnnemisMonde3.js';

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
  #figurines = new Map(); // créatures servant d'illustrations (peintes avec leur propre dessin)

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
    this.#afficherFond();
    this.#afficherEtoiles();

    textAlign(CENTER, CENTER);
    textSize(38 * u);
    titre('DÉFENDS LA BASE !', width / 2, height * 0.5 - 285 * u + Math.sin(frameCount * 0.04) * 3 * u, [255, 215, 80], 5 * u);
    noStroke();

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
    const actif = choisie && !verrou;
    panneau(x, y, l, h, { accent: choisie ? mode.couleur : null, rayon: 14 * u, epais: 4 * u, alpha: 0.96 });
    if (actif) halo(drawingContext, x + l / 2, y + 36 * u, l * 0.45, mode.couleur, 0.28, 46 * u);
    noStroke();

    textAlign(CENTER, CENTER);
    textSize(20 * u);
    titre(mode.titre, x + l / 2, y + 36 * u, [r, g, b], 2.5 * u, 255 * Math.max(a, 0.6));

    const etroit = h < 250 * u;
    if (!etroit) this.#illustration(mode.id, x + l / 2, y + 204 * u, u, verrou, choisie);
    if (verrou) this.#dessinerCadenas(x + l / 2, y + (etroit ? 92 : 210) * u, u);

    noStroke();
    fill(232, 228, 248, 255 * a);
    textSize(9 * u);
    const y1 = verrou && etroit ? y + 146 * u : y + 70 * u;
    contenu.lignes.forEach((ligne, k) => text(ligne, x + l / 2, y1 + k * 18 * u));

    fill(r, g, b, 255 * a);
    textSize(9 * u);
    text(contenu.info, x + l / 2, y + h - 74 * u);

    if (contenu.bouton) {
      const bl = 170 * u;
      const bh = 36 * u;
      const bx = x + l / 2 - bl / 2;
      const by = y + h - 22 * u - bh;
      bouton(bx, by, bl, bh, { actif: false, survole: choisie, accent: mode.couleur, rayon: 9 * u });
      noStroke();
      textSize(11 * u);
      titre(contenu.bouton, x + l / 2, by + bh / 2 - 2 * u, choisie ? [r, g, b] : [225, 220, 245], 1.6 * u);
    }
  }

  // Petite scène illustrée de chaque mode (en silhouette tant qu'il est verrouillé)
  #illustration(id, cx, cy, u, verrou, choisie) {
    const ctx = drawingContext;
    const t = choisie ? frameCount : 0;
    const figurine = (Classe, dx, dy, rayon, sens = 1) => {
      let f = this.#figurines.get(Classe);
      if (!f) this.#figurines.set(Classe, (f = new Classe(0, 0, 0, 0, 1, 1)));
      const image = Math.floor(t * 0.1) & 3;
      const saut = Math.abs(Math.sin(t * 0.08 + dx)) * 4;
      const x = cx + dx * u;
      const y = cy + dy * u;
      ombre(ctx, x, y + rayon * u * 0.95, rayon * u * 1.15, rayon * u * 0.4);
      ctx.save();
      ctx.translate(x, y - saut * u);
      ctx.scale(u, u);
      sprite(ctx, 'menu:' + Classe.name + image, rayon * 2.4, (c) => f.peindre(c, rayon, image), 0, 0, { miroir: sens < 0, alpha: verrou ? 0.22 : 1 });
      ctx.restore();
    };
    halo(ctx, cx, cy + 6 * u, 120 * u, verrou ? [120, 120, 160] : [150, 130, 255], 0.16, 56 * u);
    if (id === 'histoire') {
      this.#donjon(ctx, cx, cy - 4 * u, u);
      figurine(Ennemi1, -92, 20, 20);
      figurine(Ennemi2, 90, 16, 24, -1);
    } else if (id === 'infini') {
      figurine(Ennemi3, -88, -16, 14);
      figurine(Glitch, 86, 20, 17, -1);
      figurine(Ennemi1, -60, 30, 16);
      figurine(Gardien, 0, 2, 30);
    } else {
      figurine(Boss, 0, 4, 32);
      figurine(Ennemi1, -86, 24, 15);
      figurine(Ennemi2, 84, 24, 16, -1);
    }
  }

  #donjon(ctx, x, y, u) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(u, u);
    ombre(ctx, 0, 40, 58, 14);
    volume(ctx, boite(-30, -14, 60, 52, 5), [172, 162, 196], 0, 6, 40, 2.4);
    for (const dx of [-44, 28]) {
      volume(ctx, boite(dx, -6, 17, 44, 3), [150, 140, 178], dx + 8, 14, 22, 2.2);
      volume(ctx, poly([[dx - 4, -4], [dx + 8.5, -26], [dx + 21, -4]]), [70, 200, 145], dx + 8, -14, 14, 2.2);
    }
    for (const dx of [-30, -9, 12]) volume(ctx, boite(dx, -25, 18, 13, 2), [198, 190, 220], dx + 9, -18, 10, 2);
    plat(ctx, (c) => {
      c.moveTo(-10, 38);
      c.lineTo(-10, 20);
      c.arc(0, 20, 10, Math.PI, 0);
      c.lineTo(10, 38);
      c.closePath();
    }, '#3a2650', 2);
    for (const dx of [-21, 14]) plat(ctx, boite(dx, -2, 7, 11, 3), '#ffd873', 1.6);
    const vent = Math.sin(frameCount * 0.08) * 3;
    trait(ctx, [[0, -25], [0, -52]], '#e9e2f5', 2.4, 1.4);
    plat(ctx, poly([[0, -52], [12, -49 + vent * 0.5], [24, -46 + vent], [12, -42 + vent * 0.5], [0, -40]]), '#ff5f72', 1.8);
    ctx.restore();
  }

  #dessinerCadenas(cx, cy, u) {
    const ctx = drawingContext;
    trait(ctx, [[cx - 12 * u, cy - 6 * u], [cx - 12 * u, cy - 18 * u], [cx - 5 * u, cy - 24 * u], [cx + 5 * u, cy - 24 * u], [cx + 12 * u, cy - 18 * u], [cx + 12 * u, cy - 6 * u]], '#c9c6de', 5 * u, 2 * u);
    volume(ctx, boite(cx - 19 * u, cy - 9 * u, 38 * u, 30 * u, 6 * u), [190, 186, 214], cx, cy + 6 * u, 24 * u, 2.4);
    plat(ctx, cercle(cx, cy + 3 * u, 4.5 * u), '#1c1433', 0);
    plat(ctx, boite(cx - 2 * u, cy + 3 * u, 4 * u, 9 * u, 2 * u), '#1c1433', 0);
  }

  // Ciel du soir, lune et collines
  #afficherFond() {
    const ctx = drawingContext;
    const d = ctx.createLinearGradient(0, 0, 0, height);
    d.addColorStop(0, '#120d2b');
    d.addColorStop(0.65, '#2b1d52');
    d.addColorStop(1, '#5a3570');
    ctx.save();
    ctx.fillStyle = d;
    ctx.fillRect(0, 0, width, height);
    halo(ctx, width * 0.86, height * 0.13, 110, [255, 230, 180], 0.3);
    plat(ctx, cercle(width * 0.86, height * 0.13, 30), '#fff0cf', 0);
    plat(ctx, cercle(width * 0.86 - 9, height * 0.13 - 6, 7), '#efdcb6', 0);
    plat(ctx, cercle(width * 0.86 + 11, height * 0.13 + 9, 5), '#efdcb6', 0);
    for (const [base, amp, couleur, pas] of [[0.84, 40, '#2a1a4a', 0.006], [0.91, 30, '#1c1236', 0.009]]) {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 20; x += 20) ctx.lineTo(x, height * base + Math.sin(x * pas + base * 20) * amp);
      ctx.lineTo(width + 20, height);
      ctx.closePath();
      ctx.fillStyle = couleur;
      ctx.fill();
    }
    ctx.restore();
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
