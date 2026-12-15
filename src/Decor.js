import Qualite from './Qualite.js';
// Décor des mondes : purement visuel (aucun effet sur le gameplay).
// Il est généré UNE fois par monde (graine fixe : le décor est le même à chaque partie), puis on ne dessine
// que ce qui est visible à l'écran. Les petits détails disparaissent quand on dézoome (LOD) pour rester fluide.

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

const GRAINES = { plaine: 1234, volcan: 5678, nexus: 9012, multivers: 3456 };

export default class Decor {
  constructor(style) {
    this.style = style;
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
    const demiL = width / 2 / echelle + 80;
    const demiH = height / 2 / echelle + 80;
    const q = Qualite.niveau;
    const rangMin = Math.max(q.decorRangMin, zoomActuel >= ZOOM_PETITS ? 0 : zoomActuel >= ZOOM_MOYENS ? 1 : 2); // niveau de détail (zoom + qualité)
    push();
    if (this.style === 'plaine') this.#solPlaine();
    else if (this.style === 'nexus' || this.style === 'multivers') this.#solNexus();
    else this.#solVolcan();
    for (const e of this.elements) {
      if (e.rang < rangMin || (e.rang < 2 && e.d >= q.decorDensite)) continue; // les gros éléments restent toujours
      if (e.x < -demiL || e.x > demiL || e.y < -demiH || e.y > demiH) continue;
      this.#dessiner(e);
    }
    pop();
  }

  #dessiner(e) {
    switch (e.type) {
      case 'herbe': return this.#herbe(e);
      case 'fleur': return this.#fleur(e);
      case 'caillou': return this.#caillou(e);
      case 'buisson': return this.#buisson(e);
      case 'rocher': return this.#rocher(e);
      case 'arbre': return this.#arbre(e);
      case 'etang': return this.#etang(e);
      case 'braise': return this.#braise(e);
      case 'cendre': return this.#cendre(e);
      case 'cailloux': return this.#cailloux(e);
      case 'fissure': return this.#fissure(e);
      case 'pointe': return this.#pointe(e);
      case 'cratere': return this.#cratere(e);
      case 'flaque': return this.#flaque(e);
      case 'pixel': return this.#pixel(e);
      case 'noeud': return this.#noeud(e);
      case 'trace': return this.#trace(e);
      case 'puce': return this.#puce(e);
      case 'anneau': return this.#anneau(e);
    }
  }

  // Pulsation douce (0..1) ; figée à 0,5 en qualité basse
  #pulse(vitesse, e) {
    return Qualite.niveau.animations ? 0.5 + 0.5 * Math.sin(frameCount * vitesse + e.p) : 0.5;
  }

  // Ombre portée (désactivée en qualité moyenne / basse)
  #ombre(alpha, x, y, l, h) {
    if (!Qualite.niveau.effets) return;
    fill(0, 0, 0, alpha);
    ellipse(x, y, l, h);
  }

  // ---------- Sols (grandes zones sous la base) ----------
  #solPlaine() {
    noStroke();
    fill(60, 100, 52, 70); // clairière plus sombre autour de la base
    circle(0, 0, 820);
    fill(150, 125, 85, 55); // terre battue sous les tourelles
    circle(0, 0, 130);
  }

  #solVolcan() {
    noStroke();
    fill(30, 20, 22, 90); // sol roussi autour de la base
    circle(0, 0, 820);
    fill(20, 12, 14, 80);
    circle(0, 0, 150);
  }

  #solNexus() {
    noStroke();
    fill(24, 30, 70, 90); // dalle plus claire autour de la base
    circle(0, 0, 820);
    noFill();
    stroke(90, 130, 230, 26); // cercles concentriques et rayons : le « radar » du Nexus
    strokeWeight(1);
    for (const r of [130, 260, 390]) circle(0, 0, r * 2);
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      line(Math.cos(a) * 60, Math.sin(a) * 60, Math.cos(a) * 410, Math.sin(a) * 410);
    }
  }

  // ---------- Plaine ----------
  #herbe(e) {
    stroke(52 + e.c * 25, 105 + e.c * 30, 48, 190);
    strokeWeight(1.4);
    const s = 5 * e.t;
    line(e.x, e.y, e.x - 3, e.y - s);
    line(e.x, e.y, e.x, e.y - s * 1.3);
    line(e.x, e.y, e.x + 3, e.y - s);
  }

  #fleur(e) {
    const couleurs = [[250, 250, 245], [250, 215, 80], [240, 140, 190], [170, 150, 240]];
    const c = couleurs[Math.floor(e.c * couleurs.length)];
    noStroke();
    fill(...c);
    const r = 2.2 * e.t;
    for (let k = 0; k < 4; k++) circle(e.x + Math.cos(k * 1.57) * r, e.y + Math.sin(k * 1.57) * r, r * 1.6);
    fill(250, 200, 60);
    circle(e.x, e.y, r);
  }

  #caillou(e) {
    noStroke();
    this.#ombre(35, e.x + 1.5, e.y + 2, 11 * e.t, 6 * e.t);
    fill(125 + e.c * 25, 125 + e.c * 25, 120 + e.c * 20);
    ellipse(e.x, e.y, 10 * e.t, 6.5 * e.t);
    fill(175, 175, 168, 150);
    ellipse(e.x - 1.5, e.y - 1.2, 4.5 * e.t, 2.5 * e.t);
  }

  #buisson(e) {
    const r = 15 * e.t;
    noStroke();
    this.#ombre(40, e.x + 3, e.y + r * 0.7, r * 2.6, r * 0.9);
    fill(40, 92, 44);
    circle(e.x - r * 0.5, e.y, r * 1.3);
    circle(e.x + r * 0.5, e.y, r * 1.3);
    fill(52, 112, 54);
    circle(e.x, e.y - r * 0.3, r * 1.5);
    fill(150, 60, 70); // petites baies
    circle(e.x - r * 0.3, e.y - r * 0.1, 3);
    circle(e.x + r * 0.35, e.y - r * 0.4, 3);
  }

  #rocher(e) {
    const r = 18 * e.t;
    noStroke();
    this.#ombre(45, e.x + 4, e.y + r * 0.6, r * 2.4, r * 0.9);
    fill(112, 114, 112);
    beginShape();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + e.a;
      const d = r * (0.8 + 0.25 * Math.sin(k * 2.3 + e.p));
      vertex(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.75);
    }
    endShape(CLOSE);
    fill(150, 152, 148);
    ellipse(e.x - r * 0.25, e.y - r * 0.25, r * 0.9, r * 0.5);
  }

  #arbre(e) {
    const r = 26 * e.t;
    noStroke();
    this.#ombre(50, e.x + 6, e.y + r * 0.75, r * 2.3, r * 0.8);
    fill(105, 75, 48);
    rect(e.x - 4, e.y - 2, 8, r * 0.85, 2); // tronc
    fill(34, 86, 42);
    circle(e.x - r * 0.45, e.y - r * 0.2, r * 1.3);
    circle(e.x + r * 0.45, e.y - r * 0.2, r * 1.3);
    fill(44, 104, 50);
    circle(e.x, e.y - r * 0.6, r * 1.6);
    fill(66, 128, 62, 200);
    circle(e.x - r * 0.2, e.y - r * 0.85, r * 0.7);
  }

  #etang(e) {
    const l = 90 * e.t;
    const h = l * 0.55;
    noStroke();
    fill(150, 130, 90, 120); // berge
    ellipse(e.x, e.y, l * 1.12, h * 1.14);
    fill(58, 120, 175);
    ellipse(e.x, e.y, l, h);
    fill(92, 160, 205, 160);
    ellipse(e.x - l * 0.12, e.y - h * 0.12, l * 0.6, h * 0.5);
    noFill();
    stroke(210, 235, 250, 90 + 50 * (this.#pulse(0.04, e) * 2 - 1)); // léger scintillement
    strokeWeight(1.5);
    arc(e.x, e.y, l * 0.45, h * 0.35, 3.3, 5.6);
  }

  // ---------- Volcan ----------
  #braise(e) {
    noStroke();
    const pulse = this.#pulse(0.05, e);
    fill(255, 140 + 60 * pulse, 50, 60 + 120 * pulse);
    circle(e.x, e.y, 2.2 * e.t + pulse);
  }

  #cendre(e) {
    noStroke();
    fill(95, 80, 78, 90);
    ellipse(e.x, e.y, 16 * e.t, 8 * e.t);
    fill(120, 105, 100, 70);
    ellipse(e.x + 3, e.y - 1, 8 * e.t, 4 * e.t);
  }

  #cailloux(e) {
    noStroke();
    this.#ombre(50, e.x + 1.5, e.y + 2, 11 * e.t, 6 * e.t);
    fill(48 + e.c * 18, 38 + e.c * 14, 40 + e.c * 14);
    ellipse(e.x, e.y, 10 * e.t, 6.5 * e.t);
    fill(95, 70, 62, 140);
    ellipse(e.x - 1.5, e.y - 1.2, 4 * e.t, 2.2 * e.t);
  }

  #fissure(e) {
    const pulse = this.#pulse(0.04, e);
    push();
    translate(e.x, e.y);
    noFill();
    strokeJoin(ROUND);
    if (Qualite.niveau.effets) {
      stroke(255, 90, 30, 30 + 30 * pulse); // halo
      strokeWeight(7);
      this.#polyligne(e.pts);
    }
    stroke(255, 150 + 60 * pulse, 60, 150 + 70 * pulse); // cœur incandescent
    strokeWeight(2);
    this.#polyligne(e.pts);
    pop();
  }

  #polyligne(pts) {
    beginShape();
    for (const [x, y] of pts) vertex(x, y);
    endShape();
  }

  #pointe(e) {
    const r = 14 * e.t;
    noStroke();
    this.#ombre(55, e.x + 4, e.y + 5, r * 2.8, r * 0.9);
    for (let k = 0; k < e.n; k++) {
      const dx = (k - (e.n - 1) / 2) * r * 0.9;
      const haut = r * (1.5 + 0.7 * Math.sin(k * 2 + e.p));
      fill(46, 36, 40);
      triangle(e.x + dx - r * 0.55, e.y + r * 0.5, e.x + dx + r * 0.55, e.y + r * 0.5, e.x + dx, e.y + r * 0.5 - haut);
      fill(82, 62, 60);
      triangle(e.x + dx - r * 0.55, e.y + r * 0.5, e.x + dx, e.y + r * 0.5, e.x + dx, e.y + r * 0.5 - haut);
    }
  }

  #cratere(e) {
    const r = 34 * e.t;
    noStroke();
    fill(58, 44, 46);
    ellipse(e.x, e.y, r * 2.2, r * 1.5); // bord
    fill(22, 14, 16);
    ellipse(e.x, e.y + 2, r * 1.6, r * 1.05); // creux
    const pulse = this.#pulse(0.03, e);
    fill(255, 110, 40, 40 + 50 * pulse);
    ellipse(e.x, e.y + 4, r * 0.9, r * 0.5); // lueur au fond
  }

  #flaque(e) {
    const l = 80 * e.t;
    const h = l * 0.55;
    const pulse = this.#pulse(0.035, e);
    noStroke();
    if (Qualite.niveau.effets) {
      fill(255, 80, 30, 25 + 25 * pulse); // halo
      ellipse(e.x, e.y, l * 1.5, h * 1.6);
    }
    fill(45, 30, 32); // croûte
    ellipse(e.x, e.y, l * 1.08, h * 1.1);
    fill(220, 70, 25);
    ellipse(e.x, e.y, l, h);
    fill(255, 150 + 50 * pulse, 50, 230);
    ellipse(e.x - l * 0.08, e.y - h * 0.05, l * 0.6, h * 0.5);
    fill(255, 225, 120, 160);
    ellipse(e.x - l * 0.12, e.y - h * 0.1, l * 0.25, h * 0.2);
  }

  // ---------- Nexus ----------
  #pixel(e) {
    noStroke();
    const pulse = this.#pulse(0.03, e);
    if (e.c < 0.5) fill(80, 130, 255, 40 + 70 * pulse);
    else fill(160, 110, 255, 35 + 60 * pulse);
    const t = 2.5 * e.t;
    rect(e.x, e.y, t, t);
  }

  #noeud(e) {
    const pulse = this.#pulse(0.04, e);
    noFill();
    stroke(90, 200, 235, 60 + 60 * pulse);
    strokeWeight(1.5);
    circle(e.x, e.y, 9 * e.t);
    noStroke();
    fill(130, 230, 255, 90 + 100 * pulse);
    circle(e.x, e.y, 3 * e.t);
  }

  #trace(e) {
    const pulse = this.#pulse(0.05, e);
    push();
    translate(e.x, e.y);
    noFill();
    stroke(70, 150, 230, 55 + 40 * pulse);
    strokeWeight(2);
    this.#polyligne(e.pts);
    const fin = e.pts[e.pts.length - 1];
    noStroke();
    fill(120, 220, 255, 100 + 110 * pulse);
    circle(fin[0], fin[1], 6);
    pop();
  }

  #puce(e) {
    const l = 60 * e.t;
    const h = 40 * e.t;
    noStroke();
    this.#ombre(50, e.x + 4, e.y + 5, l * 1.1, h * 0.9);
    fill(60, 80, 150, 160); // pattes
    for (let k = 0; k < e.n; k++) {
      const dx = (k - (e.n - 1) / 2) * (l / e.n) * 1.05;
      rect(e.x + dx - 2, e.y - h / 2 - 7, 4, 8);
      rect(e.x + dx - 2, e.y + h / 2 - 1, 4, 8);
    }
    fill(26, 32, 78);
    rect(e.x - l / 2, e.y - h / 2, l, h, 4);
    fill(46, 58, 120);
    rect(e.x - l / 2 + 5, e.y - h / 2 + 5, l - 10, h - 10, 2);
    const pulse = this.#pulse(0.03, e);
    fill(110, 220, 255, 60 + 120 * pulse);
    circle(e.x - l / 2 + 10, e.y - h / 2 + 10, 4);
  }

  #anneau(e) {
    const pulse = this.#pulse(0.025, e);
    noFill();
    for (let k = 0; k < 3; k++) {
      stroke(110, 140, 255, 30 + 50 * pulse - k * 10);
      strokeWeight(2);
      circle(e.x, e.y, (30 + k * 26) * e.t * (1 + 0.05 * pulse));
    }
    noStroke();
    fill(150, 180, 255, 40 + 80 * pulse);
    circle(e.x, e.y, 8 * e.t);
  }
}
