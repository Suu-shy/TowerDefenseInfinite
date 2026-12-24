import Qualite from './Qualite.js';
import { plat, volume, trait, cercle, ovale, poly, boite, reguliers, halo, rgb, teinter, ENCRE } from './Art.js';
// Décor des mondes : purement visuel (aucun effet sur le gameplay).
// Il est généré UNE fois par monde (graine fixe : le décor est le même à chaque partie). Tout ce qui ne bouge
// pas est peint dans une image gardée en mémoire ; seules les lueurs et les particules sont redessinées. Les petits détails disparaissent quand on dézoome (LOD) pour rester fluide.

const RAYON_MONDE = 2200; // le décor couvre un disque de ce rayon autour de la base (dézoom max inclus)
const ZOOM_PETITS = 0.6; // en dessous : plus de petits détails (herbe, braises, cailloux...)
const ZOOM_MOYENS = 0.4; // en dessous : plus d'éléments moyens (buissons, fissures, pointes) : seuls les gros restent

// Générateur pseudo-aléatoire à graine (mulberry32) : même décor à chaque partie
function aleatoire(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// type -> [nombre, distance minimale à la base, rang de détail : 0 = petit, 1 = moyen, 2 = gros]
const PROFILS = {
  plaine: {
    herbe: [3200, 55, 0],
    fleur: [800, 55, 0],
    caillou: [500, 60, 0],
    buisson: [380, 370, 1],
    rocher: [90, 380, 2],
    arbre: [130, 400, 2],
    etang: [14, 520, 2],
  },
  volcan: {
    braise: [1500, 50, 0],
    cendre: [650, 60, 0],
    cailloux: [700, 60, 0],
    fissure: [260, 360, 1],
    pointe: [220, 380, 1],
    cratere: [40, 420, 2],
    flaque: [60, 480, 2],
  },
  // Mode Infini : un patchwork des trois mondes
  multivers: {
    herbe: [900, 55, 0],
    fleur: [250, 55, 0],
    braise: [700, 55, 0],
    pixel: [1100, 55, 0],
    buisson: [140, 370, 1],
    fissure: [120, 360, 1],
    trace: [140, 330, 1],
    rocher: [40, 380, 2],
    arbre: [50, 400, 2],
    cratere: [20, 420, 2],
    puce: [30, 400, 2],
    anneau: [12, 480, 2],
  },
  nexus: {
    pixel: [2600, 55, 0],
    noeud: [260, 100, 1],
    trace: [300, 330, 1],
    puce: [60, 400, 2],
    anneau: [24, 480, 2],
  },
};

const MARGE = 24; // pixels en plus autour de l'écran : la caméra peut trembler sans montrer le bord
const DEBOUT = new Set(['buisson', 'rocher', 'arbre', 'pointe']); // objets en volume : dessinés par-dessus le reste
const ANIMES = new Set(['braise', 'flaque', 'cratere', 'etang', 'noeud', 'pixel', 'trace', 'puce', 'anneau']);

const GRAINES = { plaine: 1234, volcan: 5678, nexus: 9012, multivers: 3456 };

export default class Decor {
  #couche = null; // image du sol et des objets immobiles
  #cle = ''; // ce qui oblige à la repeindre : taille d'écran, zoom, qualité
  #animes = []; // éléments visibles qui ont une lueur à animer

  constructor(style, fond = [40, 40, 40]) {
    this.style = style;
    this.fond = fond;
    const hasard = aleatoire(GRAINES[style]);
    this.elements = [];
    let numero = 0;
    for (const [type, [nombre, distMin, rang]] of Object.entries(PROFILS[style])) {
      for (let i = 0; i < nombre; i++) {
        const angle = hasard() * Math.PI * 2;
        const distance = distMin + Math.sqrt(hasard()) * (RAYON_MONDE - distMin);
        const e = this.#creer(type, rang, Math.cos(angle) * distance, Math.sin(angle) * distance, hasard);
        e.d = (numero++ * 0.6180339887) % 1; // tirage stable : sert à éclaircir le décor en qualité réduite
        this.elements.push(e);
      }
    }
  }

  // Tire les paramètres propres à chaque élément (taille, teinte, orientation) une fois pour toutes
  #creer(type, rang, x, y, h) {
    const e = { type, rang, x, y, t: 0.7 + h() * 0.8, a: h() * Math.PI * 2, c: h(), p: h() * 6.28 };
    if (type === 'fissure') {
      // petite ligne brisée de 4 points, orientée au hasard
      e.pts = [];
      let px = 0;
      let py = 0;
      let dir = e.a;
      for (let k = 0; k < 4; k++) {
        e.pts.push([px, py]);
        dir += (h() - 0.5) * 1.4;
        const l = 14 + h() * 20;
        px += Math.cos(dir) * l;
        py += Math.sin(dir) * l;
      }
    }
    if (type === 'pointe') e.n = 2 + Math.floor(h() * 3); // nombre de pics
    if (type === 'trace') {
      // piste de circuit imprimé : segments à angle droit, terminée par un nœud
      e.pts = [[0, 0]];
      let px = 0;
      let py = 0;
      let horizontal = h() < 0.5;
      const nb = 3 + Math.floor(h() * 3);
      for (let k = 0; k < nb; k++) {
        const l = (30 + h() * 70) * (h() < 0.5 ? -1 : 1);
        if (horizontal) px += l;
        else py += l;
        horizontal = !horizontal;
        e.pts.push([px, py]);
      }
    }
    if (type === 'puce') e.n = 3 + Math.floor(h() * 4); // pattes de chaque côté
    return e;
  }

  // zoomActuel = zoom de la caméra ; echelle = échelle réelle monde -> écran
  afficher(echelle, zoomActuel) {
    const ctx = drawingContext;
    const t = ctx.getTransform(); // monde -> pixels (centre, zoom, secousse, densité)
    const W = ctx.canvas.width + MARGE * 2;
    const H = ctx.canvas.height + MARGE * 2;
    const q = Qualite.niveau;
    const cle = [W, H, t.a.toFixed(4), q.decorRangMin, q.decorDensite, q.effets].join();
    if (cle !== this.#cle) {
      this.#cle = cle;
      this.#peindre(W, H, t.a, echelle, zoomActuel);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.#couche, Math.round(t.e - W / 2), Math.round(t.f - H / 2));
    ctx.restore();
    for (const e of this.#animes) this.#animer(ctx, e);
    if (q.effets && q.animations) this.#ambiance(ctx, echelle);
  }

  // Repeint l'image de fond (seulement quand le zoom, l'écran ou la qualité changent)
  #peindre(W, H, a, echelle, zoomActuel) {
    const c = (this.#couche ??= document.createElement('canvas'));
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = rgb(this.fond);
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2);
    ctx.scale(a, a);
    const demiL = W / 2 / a + 80;
    const demiH = H / 2 / a + 80;
    const q = Qualite.niveau;
    const rangMin = Math.max(q.decorRangMin, zoomActuel >= ZOOM_PETITS ? 0 : zoomActuel >= ZOOM_MOYENS ? 1 : 2); // niveau de détail (zoom + qualité)
    const visibles = this.elements.filter(
      (e) => !(e.rang < rangMin || (e.rang < 2 && e.d >= q.decorDensite)) && e.x > -demiL && e.x < demiL && e.y > -demiH && e.y < demiH
    );
    this.#sol(ctx, demiL, demiH);
    // d'abord ce qui est à plat, puis les volumes du plus loin au plus proche (ils se chevauchent correctement)
    for (const e of visibles) if (!DEBOUT.has(e.type)) this.#dessiner(ctx, e);
    for (const e of visibles.filter((e) => DEBOUT.has(e.type)).sort((u, v) => u.y - v.y)) this.#dessiner(ctx, e);
    this.#animes = visibles.filter((e) => ANIMES.has(e.type) && (e.type !== 'pixel' || e.d < 0.12));
  }

  #dessiner(ctx, e) {
    switch (e.type) {
      case 'herbe': return this.#herbe(ctx, e);
      case 'fleur': return this.#fleur(ctx, e);
      case 'caillou': return this.#caillou(ctx, e, [158, 160, 168]);
      case 'buisson': return this.#buisson(ctx, e);
      case 'rocher': return this.#rocher(ctx, e);
      case 'arbre': return this.#arbre(ctx, e);
      case 'etang': return this.#etang(ctx, e);
      case 'braise': return plat(ctx, cercle(e.x, e.y, 1.3 * e.t), '#ff9a3c', 0);
      case 'cendre': return this.#cendre(ctx, e);
      case 'cailloux': return this.#caillou(ctx, e, [88 + e.c * 20, 68 + e.c * 14, 74]);
      case 'fissure': return this.#fissure(ctx, e);
      case 'pointe': return this.#pointe(ctx, e);
      case 'cratere': return this.#cratere(ctx, e);
      case 'flaque': return this.#flaque(ctx, e);
      case 'pixel': return this.#pixel(ctx, e);
      case 'noeud': return this.#noeud(ctx, e);
      case 'trace': return this.#trace(ctx, e);
      case 'puce': return this.#puce(ctx, e);
      case 'anneau': return this.#anneau(ctx, e);
    }
  }

  // ---------- Sol : texture, grandes taches, lumière et place centrale ----------
  #sol(ctx, demiL, demiH) {
    const style = this.style;
    const clair = teinter(this.fond, 0.12);
    const sombre = teinter(this.fond, -0.22);

    // grain : une petite tuile répétée
    const tuile = document.createElement('canvas');
    tuile.width = tuile.height = 256;
    const g = tuile.getContext('2d');
    const h = aleatoire(GRAINES[style] + 7);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = rgb(h() < 0.5 ? clair : sombre, 0.16 + h() * 0.2);
      const r = 1 + h() * 3.5;
      const x = 6 + h() * 244;
      const y = 6 + h() * 244;
      g.beginPath();
      if (style === 'nexus') g.rect(x, y, r, r);
      else g.ellipse(x, y, r * 1.4, r * 0.8, h() * 3, 0, Math.PI * 2);
      g.fill();
    }
    ctx.fillStyle = ctx.createPattern(tuile, 'repeat');
    ctx.fillRect(-demiL, -demiH, demiL * 2, demiH * 2);

    // grandes taches douces : le sol n'est pas uniforme
    const hasard = aleatoire(GRAINES[style] + 99);
    for (let i = 0; i < 190; i++) {
      const x = (hasard() - 0.5) * RAYON_MONDE * 2;
      const y = (hasard() - 0.5) * RAYON_MONDE * 2;
      const r = 70 + hasard() * 190;
      let couleur = hasard() < 0.5 ? clair : sombre;
      if (style === 'multivers') couleur = [[70, 130, 80], [150, 70, 50], [70, 80, 180]][i % 3];
      if (Math.abs(x) - r > demiL || Math.abs(y) - r > demiH) continue;
      this.#tache(ctx, x, y, r, couleur, style === 'multivers' ? 0.28 : 0.55);
    }

    // clairière et lumière autour de la base
    const lumiere = { plaine: [255, 240, 160], volcan: [255, 120, 50], nexus: [80, 150, 255], multivers: [190, 120, 255] }[style];
    this.#tache(ctx, 0, 0, 470, sombre, 0.5);
    this.#tache(ctx, 0, 0, 330, lumiere, 0.17);
    if (style === 'nexus' || style === 'multivers') this.#radar(ctx);
    this.#place(ctx);
  }

  #tache(ctx, x, y, r, couleur, alpha) {
    const d = ctx.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, rgb(couleur, alpha));
    d.addColorStop(0.55, rgb(couleur, alpha * 0.6));
    d.addColorStop(1, rgb(couleur, 0));
    ctx.fillStyle = d;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Place pavée sous la base
  #place(ctx) {
    const pierre = { plaine: [178, 160, 128], volcan: [104, 80, 82], nexus: [70, 82, 150], multivers: [112, 96, 150] }[this.style];
    const h = aleatoire(31);
    plat(ctx, cercle(0, 0, 66), rgb(teinter(pierre, -0.4), 0.8), 0);
    for (const [r, n] of [[58, 16], [45, 12], [32, 8]]) {
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2 + r;
        const a1 = a0 + (Math.PI * 2) / n - 0.07;
        const v = teinter(pierre, (h() - 0.5) * 0.25);
        plat(ctx, (c) => {
          c.moveTo(Math.cos(a0) * (r + 6), Math.sin(a0) * (r + 6));
          c.arc(0, 0, r + 6, a0, a1);
          c.arc(0, 0, r - 5, a1, a0, true);
          c.closePath();
        }, rgb(v, 0.9), 0);
      }
    }
  }

  // Cercles concentriques et rayons : le « radar » du Nexus
  #radar(ctx) {
    ctx.strokeStyle = 'rgba(120,160,255,0.17)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const r of [130, 260, 390]) {
      ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
      ctx.lineTo(Math.cos(a) * 410, Math.sin(a) * 410);
    }
    ctx.stroke();
  }

  #ombre(ctx, x, y, rx, ry, alpha = 0.26) {
    if (Qualite.niveau.effets) plat(ctx, ovale(x, y, rx, ry), 'rgba(15,5,35,' + alpha + ')', 0);
  }

  // Plusieurs boules fondues en une seule silhouette cerclée d'encre (feuillages)
  #feuillage(ctx, boules, couleur) {
    for (const [x, y, r] of boules) plat(ctx, cercle(x, y, r + 1.8), ENCRE, 0);
    for (const [x, y, r] of boules) plat(ctx, cercle(x, y, r), teinter(couleur, -0.22), 0);
    for (const [x, y, r] of boules) plat(ctx, cercle(x - r * 0.12, y - r * 0.18, r * 0.8), couleur, 0);
    for (const [x, y, r] of boules) plat(ctx, ovale(x - r * 0.3, y - r * 0.42, r * 0.34, r * 0.24, -0.5), teinter(couleur, 0.24), 0);
  }

  // ---------- Plaine ----------
  #herbe(ctx, e) {
    const s = 6 * e.t;
    const vert = [70 + e.c * 40, 122 + e.c * 40, 62];
    for (const [dx, hh, f] of [[-3, s, -0.25], [3, s, -0.1], [0, s * 1.4, 0.2]]) {
      plat(ctx, poly([[e.x - 2, e.y], [e.x + dx * 1.4, e.y - hh], [e.x + 2, e.y]]), teinter(vert, f), 0);
    }
  }

  #fleur(ctx, e) {
    const couleurs = [[255, 252, 240], [255, 216, 80], [255, 140, 190], [176, 160, 255]];
    const couleur = couleurs[Math.floor(e.c * couleurs.length)];
    const r = 2.5 * e.t;
    trait(ctx, [[e.x, e.y], [e.x + 1, e.y + 5]], '#3f7a3c', 1.4);
    plat(ctx, (c) => {
      for (let k = 0; k < 5; k++) cercle(e.x + Math.cos(k * 1.2566 + e.a) * r, e.y + Math.sin(k * 1.2566 + e.a) * r, r * 0.8)(c);
    }, couleur, 0);
    plat(ctx, cercle(e.x, e.y, r * 0.7), '#f09a28', 0);
  }

  #caillou(ctx, e, couleur) {
    this.#ombre(ctx, e.x + 1.5, e.y + 3, 6.5 * e.t, 3 * e.t);
    plat(ctx, ovale(e.x, e.y, 6 * e.t, 4.2 * e.t), couleur, 1.2);
    plat(ctx, ovale(e.x - 1.5 * e.t, e.y - 1.4 * e.t, 2.8 * e.t, 1.5 * e.t), teinter(couleur, 0.35), 0);
  }

  #buisson(ctx, e) {
    const r = 15 * e.t;
    this.#ombre(ctx, e.x + 3, e.y + r * 0.7, r * 1.4, r * 0.5);
    this.#feuillage(ctx, [[e.x - r * 0.6, e.y + r * 0.1, r * 0.62], [e.x + r * 0.6, e.y + r * 0.1, r * 0.62], [e.x, e.y - r * 0.25, r * 0.82]], [78, 148 + e.c * 24, 66]);
    for (const [dx, dy] of [[-0.45, 0.1], [0.3, -0.45], [0.55, 0.2]]) plat(ctx, cercle(e.x + dx * r, e.y + dy * r, 2.6), '#ff5f72', 1);
  }

  #rocher(ctx, e) {
    const r = 18 * e.t;
    this.#ombre(ctx, e.x + 4, e.y + r * 0.62, r * 1.3, r * 0.45, 0.3);
    const pts = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + e.a;
      const d = r * (0.8 + 0.25 * Math.sin(k * 2.3 + e.p));
      pts.push([e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.75]);
    }
    volume(ctx, poly(pts), [142, 144, 160], e.x, e.y, r, 2);
    trait(ctx, [[e.x - r * 0.1, e.y - r * 0.4], [e.x + r * 0.18, e.y - r * 0.05], [e.x + r * 0.08, e.y + r * 0.28]], 'rgba(30,20,60,0.45)', 1.6);
    if (e.c > 0.5) plat(ctx, ovale(e.x - r * 0.35, e.y - r * 0.38, r * 0.36, r * 0.18, -0.3), '#7fb350', 0);
  }

  #arbre(ctx, e) {
    const r = 26 * e.t;
    this.#ombre(ctx, e.x + 9, e.y + r * 0.8, r * 1.25, r * 0.45, 0.3);
    volume(ctx, poly([[e.x - 4, e.y - 4], [e.x + 4, e.y - 4], [e.x + 6, e.y + r * 0.82], [e.x - 6, e.y + r * 0.82]]), [140, 96, 66], e.x, e.y + r * 0.3, 9, 1.8);
    if (e.c < 0.3) {
      // sapin : trois étages
      for (let k = 0; k < 3; k++) {
        const y = e.y + r * 0.2 - k * r * 0.52;
        const l = r * (1.05 - k * 0.24);
        volume(ctx, poly([[e.x - l, y], [e.x, y - r * 0.95], [e.x + l, y], [e.x, y + r * 0.14]]), [54, 122, 84], e.x, y - r * 0.3, l, 2);
      }
    } else {
      this.#feuillage(ctx, [[e.x - r * 0.52, e.y - r * 0.28, r * 0.6], [e.x + r * 0.52, e.y - r * 0.28, r * 0.6], [e.x, e.y - r * 0.75, r * 0.76]], e.c > 0.9 ? [224, 150, 62] : [66, 132 + e.c * 34, 60]);
    }
  }

  #etang(ctx, e) {
    const l = 90 * e.t;
    const h = l * 0.55;
    plat(ctx, ovale(e.x, e.y, l * 0.58, h * 0.6), [190, 166, 112], 2);
    const d = ctx.createLinearGradient(0, e.y - h / 2, 0, e.y + h / 2);
    d.addColorStop(0, '#2e6fb0');
    d.addColorStop(1, '#66bfd8');
    plat(ctx, ovale(e.x, e.y + 1, l * 0.5, h * 0.48), d, 1.6);
    for (const [dx, dy, r] of [[-0.22, 0.08, 7], [0.18, -0.1, 5], [0.24, 0.16, 6]]) {
      plat(ctx, (c) => {
        c.moveTo(e.x + dx * l, e.y + dy * h);
        c.ellipse(e.x + dx * l, e.y + dy * h, r * e.t, r * 0.6 * e.t, 0, e.a, e.a + 5.5);
        c.closePath();
      }, '#6fb556', 1.2);
    }
    plat(ctx, cercle(e.x - 0.22 * l, e.y + 0.06 * h, 2.4), '#ff9ac4', 1);
  }

  // ---------- Volcan ----------
  #cendre(ctx, e) {
    plat(ctx, ovale(e.x, e.y, 9 * e.t, 4.5 * e.t), 'rgba(128,108,112,0.4)', 0);
    plat(ctx, ovale(e.x + 3, e.y - 1, 4.5 * e.t, 2.2 * e.t), 'rgba(160,138,138,0.35)', 0);
  }

  #fissure(ctx, e) {
    const pts = e.pts.map(([x, y]) => [e.x + x, e.y + y]);
    trait(ctx, pts, 'rgba(25,8,16,0.85)', 7);
    if (Qualite.niveau.effets) trait(ctx, pts, 'rgba(255,90,30,0.4)', 5);
    trait(ctx, pts, '#ffa63c', 2);
  }

  #pointe(ctx, e) {
    const r = 14 * e.t;
    this.#ombre(ctx, e.x + 4, e.y + r * 0.55, r * 1.5, r * 0.45, 0.35);
    for (let k = 0; k < e.n; k++) {
      const x = e.x + (k - (e.n - 1) / 2) * r * 0.9;
      const haut = r * (1.5 + 0.7 * Math.sin(k * 2 + e.p));
      const bas = e.y + r * 0.5;
      plat(ctx, poly([[x - r * 0.55, bas], [x, bas - haut], [x + r * 0.55, bas]]), [62, 44, 62], 2);
      plat(ctx, poly([[x - r * 0.38, bas - 1.5], [x, bas - haut + 4], [x, bas - 1.5]]), [120, 88, 100], 0);
    }
  }

  #cratere(ctx, e) {
    const r = 34 * e.t;
    plat(ctx, ovale(e.x, e.y, r * 1.14, r * 0.78), [108, 78, 80], 2.2);
    plat(ctx, ovale(e.x, e.y + 2, r * 0.82, r * 0.54), [34, 18, 28], 1.8);
    plat(ctx, ovale(e.x, e.y + r * 0.14, r * 0.45, r * 0.24), 'rgba(255,120,45,0.55)', 0);
  }

  #flaque(ctx, e) {
    const l = 80 * e.t;
    const h = l * 0.55;
    if (Qualite.niveau.effets) this.#tache(ctx, e.x, e.y, l * 0.95, [255, 90, 30], 0.35);
    plat(ctx, ovale(e.x, e.y, l * 0.55, h * 0.57), [74, 44, 50], 2.2);
    const d = ctx.createRadialGradient(e.x - l * 0.1, e.y - h * 0.08, 0, e.x, e.y, l * 0.52);
    d.addColorStop(0, '#ffe680');
    d.addColorStop(0.4, '#ff9a2e');
    d.addColorStop(1, '#d9421c');
    plat(ctx, ovale(e.x, e.y, l * 0.46, h * 0.45), d, 1.6);
    for (const [dx, dy, r] of [[-0.18, 0.12, 6], [0.22, -0.02, 4]]) plat(ctx, ovale(e.x + dx * l, e.y + dy * h, r, r * 0.6), [110, 48, 40], 0);
  }

  // ---------- Nexus ----------
  #pixel(ctx, e) {
    const t = 2.8 * e.t;
    ctx.fillStyle = e.c < 0.5 ? 'rgba(100,150,255,0.5)' : 'rgba(180,120,255,0.45)';
    ctx.fillRect(e.x, e.y, t, t);
  }

  #noeud(ctx, e) {
    plat(ctx, reguliers(e.x, e.y, 6.5 * e.t, 6), [34, 44, 96], 1.6);
    ctx.strokeStyle = 'rgba(120,225,250,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 3.5 * e.t, 0, Math.PI * 2);
    ctx.stroke();
  }

  #trace(ctx, e) {
    const pts = e.pts.map(([x, y]) => [e.x + x, e.y + y]);
    trait(ctx, pts, 'rgba(14,16,44,0.75)', 6);
    trait(ctx, pts, 'rgba(80,165,240,0.55)', 2.4);
    for (const p of [pts[0], pts[pts.length - 1]]) {
      plat(ctx, cercle(p[0], p[1], 4), [46, 62, 120], 1.4);
      plat(ctx, cercle(p[0], p[1], 1.8), '#8fe6ff', 0);
    }
  }

  #puce(ctx, e) {
    const l = 60 * e.t;
    const h = 40 * e.t;
    this.#ombre(ctx, e.x + 5, e.y + h * 0.5, l * 0.65, h * 0.35, 0.3);
    for (let k = 0; k < e.n; k++) {
      const dx = (k - (e.n - 1) / 2) * (l / e.n) * 1.05;
      for (const y of [e.y - h / 2 - 7, e.y + h / 2 - 1]) plat(ctx, boite(e.x + dx - 2, y, 4, 8, 1), [168, 178, 214], 1.2);
    }
    volume(ctx, boite(e.x - l / 2, e.y - h / 2, l, h, 5), [52, 60, 120], e.x, e.y, l * 0.55, 2);
    plat(ctx, boite(e.x - l / 2 + 7, e.y - h / 2 + 7, l - 14, h - 14, 3), [30, 34, 80], 1.4);
    plat(ctx, cercle(e.x - l / 2 + 11, e.y - h / 2 + 11, 2.6), '#8ff0ff', 0);
  }

  #anneau(ctx, e) {
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = 'rgba(130,160,255,' + (0.34 - k * 0.08) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, ((30 + k * 26) * e.t) / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    plat(ctx, reguliers(e.x, e.y, 6 * e.t, 4), [150, 180, 255], 1.4);
  }

  // ---------- Ce qui bouge ----------
  #animer(ctx, e) {
    const anime = Qualite.niveau.animations;
    const p = anime ? 0.5 + 0.5 * Math.sin(frameCount * 0.04 + e.p) : 0.5;
    const effets = Qualite.niveau.effets;
    switch (e.type) {
      case 'braise':
        if (effets) halo(ctx, e.x, e.y, 4 + 4 * p, [255, 140, 50], 0.35 + 0.5 * p);
        break;
      case 'flaque': {
        const l = 80 * e.t;
        if (effets) halo(ctx, e.x, e.y, l * 0.5, [255, 130, 40], 0.1 + 0.2 * p, l * 0.3);
        if (!anime) break;
        const v = (frameCount * 0.008 + e.c) % 1; // une bulle qui gonfle puis éclate
        ctx.strokeStyle = 'rgba(255,240,160,' + (1 - v) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(e.a) * l * 0.2, e.y + Math.sin(e.a) * l * 0.1, 2 + v * 6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'cratere':
        if (effets) halo(ctx, e.x, e.y + 4, 24 * e.t, [255, 100, 35], 0.25 * p, 14 * e.t);
        break;
      case 'etang': {
        const l = 90 * e.t;
        ctx.strokeStyle = 'rgba(225,245,255,' + (0.25 + 0.55 * p) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(e.x + l * 0.08, e.y - 2, l * (0.16 + 0.03 * p), l * 0.09, 0, 3.6, 5.2);
        ctx.stroke();
        break;
      }
      case 'noeud':
        if (effets) halo(ctx, e.x, e.y, 9 * e.t, [120, 225, 255], 0.2 + 0.6 * p);
        break;
      case 'pixel':
        if (effets) halo(ctx, e.x, e.y, 6, e.c < 0.5 ? [100, 150, 255] : [180, 120, 255], p);
        break;
      case 'trace': {
        if (!anime || !effets) break;
        // une impulsion court le long de la piste
        const k = (frameCount * 0.018 + e.c * 3) % (e.pts.length - 1);
        const i = Math.floor(k);
        const f = k - i;
        const [x0, y0] = e.pts[i];
        const [x1, y1] = e.pts[i + 1];
        halo(ctx, e.x + x0 + (x1 - x0) * f, e.y + y0 + (y1 - y0) * f, 8, [130, 230, 255], 1);
        break;
      }
      case 'puce':
        if (effets) halo(ctx, e.x - 30 * e.t + 11, e.y - 20 * e.t + 11, 9, [130, 240, 255], p);
        break;
      case 'anneau':
        if (effets) halo(ctx, e.x, e.y, 30 * e.t * (0.8 + 0.3 * p), [120, 150, 255], 0.2 + 0.2 * p);
        break;
    }
  }

  // Quelques particules qui flottent devant le décor : pollen, braises, lucioles, étoiles (selon le monde)
  #ambiance(ctx, echelle) {
    const L = width / echelle;
    const H = height / echelle;
    const boucle = (v, m) => ((v % m) + m) % m - m / 2;
    const [couleur, vx, vy, r] = {
      plaine: [[255, 250, 190], 0.25, 0.08, 3.2],
      volcan: [[255, 130, 50], 0.12, -0.55, 3.4],
      nexus: [[120, 210, 255], 0.02, -0.18, 2.8],
      multivers: [[200, 140, 255], -0.15, -0.2, 3.2],
    }[this.style];
    for (let i = 0; i < 34; i++) {
      const x = boucle(i * 397.3 + frameCount * vx * (0.6 + (i % 5) * 0.2) + Math.sin(frameCount * 0.013 + i) * 25, L);
      const y = boucle(i * 211.7 + frameCount * vy * (0.6 + (i % 4) * 0.25) + Math.cos(frameCount * 0.017 + i * 2) * 18, H);
      const eclat = 0.35 + 0.35 * Math.sin(frameCount * 0.045 + i * 1.7);
      halo(ctx, x, y, (r + (i % 3)) / Math.min(1, echelle), couleur, eclat);
    }
  }
}
