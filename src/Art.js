// Boîte à outils graphique : tout le style « figurines dessinées » passe par ici.
//   - palette : contour à l'encre, ombrage en aplats (lumière en haut à gauche)
//   - sprites : chaque figurine est peinte UNE fois dans un canvas caché, puis recopiée (très rapide)
//   - halos, ombres, panneaux et boutons de l'interface
// Les fonctions travaillent directement sur le contexte Canvas 2D (`drawingContext` de q5).

export const ENCRE = '#1c1433';
const CACHE_MAX = 700;
const cache = new Map();

// ---------- Couleurs ----------
export function rgb([r, g, b], a = 1) {
  return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')';
}

// f > 0 : éclaircit (vers le blanc) ; f < 0 : assombrit (vers une ombre légèrement violette)
export function teinter(c, f) {
  const vers = f > 0 ? [255, 252, 235] : [30, 14, 60];
  const k = Math.abs(f);
  return c.map((v, i) => v + (vers[i] - v) * k);
}

// ---------- Formes (ajoutent un tracé au chemin courant) ----------
export const cercle = (x, y, r) => (ctx) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

export const ovale = (x, y, rx, ry, angle = 0) => (ctx) => {
  ctx.moveTo(x + Math.cos(angle) * rx, y + Math.sin(angle) * rx);
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
};

export const poly = (points) => (ctx) => {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

export const boite = (x, y, l, h, r = 2) => (ctx) => ctx.roundRect(x, y, l, h, r);

export const reguliers = (x, y, r, n, angle = 0, ry = r) =>
  poly(Array.from({ length: n }, (_, i) => [x + Math.cos(angle + (i / n) * Math.PI * 2) * r, y + Math.sin(angle + (i / n) * Math.PI * 2) * ry]));

// Remplit et contoure un tracé d'une seule couleur
export function plat(ctx, forme, couleur, contour = 1.6) {
  ctx.beginPath();
  forme(ctx);
  ctx.fillStyle = Array.isArray(couleur) ? rgb(couleur) : couleur;
  ctx.fill();
  if (contour > 0) {
    ctx.lineWidth = contour;
    ctx.strokeStyle = ENCRE;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// Forme « en volume » : trois aplats (lumière, teinte, ombre) façon dessin animé, puis contour.
// (x, y, r) = centre et taille de la forme, pour placer la lumière.
export function volume(ctx, forme, couleur, x, y, r, contour = 2) {
  const d = ctx.createRadialGradient(x - r * 0.35, y - r * 0.5, 0, x - r * 0.12, y - r * 0.18, r * 1.4);
  const clair = rgb(teinter(couleur, 0.38));
  const base = rgb(couleur);
  const sombre = rgb(teinter(couleur, -0.32));
  d.addColorStop(0, clair);
  d.addColorStop(0.28, clair);
  d.addColorStop(0.3, base);
  d.addColorStop(0.7, base);
  d.addColorStop(0.72, sombre);
  d.addColorStop(1, sombre);
  plat(ctx, forme, d, contour);
}

export function trait(ctx, points, couleur, largeur, contour = 0) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (contour > 0) {
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = largeur + contour * 2;
    ctx.stroke();
  }
  ctx.strokeStyle = Array.isArray(couleur) ? rgb(couleur) : couleur;
  ctx.lineWidth = largeur;
  ctx.stroke();
}

// Œil de créature : blanc cerclé, pupille décalée vers là où elle regarde
export function oeil(ctx, x, y, r, iris = ENCRE, dx = 0.3, dy = 0.1) {
  plat(ctx, cercle(x, y, r), '#fffaf0', Math.max(1, r * 0.3));
  plat(ctx, cercle(x + r * dx, y + r * dy, r * 0.52), iris, 0);
  plat(ctx, cercle(x + r * dx - r * 0.18, y + r * dy - r * 0.2, r * 0.17), '#ffffff', 0);
}

// ---------- Sprites ----------
// Pixels réels par unité dessinée
function finesse(t) {
  return Math.min(4, Math.max(0.3, Math.round(Math.hypot(t.a, t.b) * 100) / 100));
}

function fabriquer(cote, k, peindre, blanc, miroir) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(cote * k);
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.scale(miroir ? -k : k, k);
  peindre(ctx);
  if (blanc) {
    // silhouette blanchie : clignotement quand la créature est touchée
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

// Dessine le sprite `cle` centré en (x, y). `demi` = demi-côté du dessin, `peindre(ctx)` autour de (0, 0).
export function sprite(ctx, cle, demi, peindre, x, y, { angle = 0, sx = 1, sy = 1, alpha = 1, blanc = false, miroir = false } = {}) {
  const t = ctx.getTransform();
  const k = finesse(t); // indépendant de l'étirement (sx), sinon le cache se régénère sans cesse
  const id = cle + '@' + k + (blanc ? 'b' : '') + (miroir ? 'm' : '');
  let image = cache.get(id);
  if (!image) {
    if (cache.size >= CACHE_MAX) cache.clear();
    image = fabriquer(demi * 2, k, peindre, blanc, miroir);
    cache.set(id, image);
  }
  const ancienAlpha = ctx.globalAlpha;
  ctx.globalAlpha = ancienAlpha * alpha;
  if (angle === 0 && sx === 1 && sy === 1 && t.b === 0 && t.c === 0) {
    // cas courant : copie pixel pour pixel, calée sur la grille (bien plus rapide qu'une image rééchantillonnée)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(image, Math.round(t.a * x + t.e - image.width / 2), Math.round(t.d * y + t.f - image.height / 2));
    ctx.setTransform(t);
  } else {
    const cote = image.width / k;
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(image, (-cote * sx) / 2, (-cote * sy) / 2, cote * sx, cote * sy);
    ctx.restore();
  }
  ctx.globalAlpha = ancienAlpha;
}

// ---------- Lumières et ombres ----------
const degrades = new Map();

function degrade(cle, arrets) {
  let c = degrades.get(cle);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const d = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [t, col] of arrets) d.addColorStop(t, col);
  ctx.fillStyle = d;
  ctx.fillRect(0, 0, 64, 64);
  degrades.set(cle, c);
  return c;
}

// Halo lumineux additif (les superpositions s'éclaircissent)
export function halo(ctx, x, y, r, couleur, alpha = 1, ry = r) {
  if (alpha <= 0 || r <= 0) return;
  const [cr, cg, cb] = couleur.map((v) => Math.round(v / 8) * 8);
  const image = degrade('h' + cr + ',' + cg + ',' + cb, [[0, rgb([cr, cg, cb], 1)], [0.35, rgb([cr, cg, cb], 0.55)], [1, rgb([cr, cg, cb], 0)]]);
  const a = ctx.globalAlpha;
  const mode = ctx.globalCompositeOperation;
  ctx.globalAlpha = a * Math.min(1, alpha);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(image, x - r, y - ry, r * 2, ry * 2);
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = mode;
}

// Ombre portée douce, au sol
export function ombre(ctx, x, y, rx, ry = rx * 0.45, alpha = 1) {
  const l = Math.round(rx);
  const h = Math.round(ry);
  sprite(ctx, 'ombre:' + l + ':' + h, l + 1, (c) => {
    const image = degrade('ombre', [[0, 'rgba(15,6,35,0.55)'], [0.65, 'rgba(15,6,35,0.4)'], [1, 'rgba(15,6,35,0)']]);
    c.drawImage(image, -l, -h, l * 2, h * 2);
  }, x, y, { alpha });
}

// Barre de progression arrondie et cerclée
export function jauge(ctx, x, y, l, h, part, couleur) {
  if (h < 5) {
    // barres des créatures : deux rectangles suffisent (il peut y en avoir des centaines)
    ctx.fillStyle = ENCRE;
    ctx.fillRect(x - 1.2, y - 1.2, l + 2.4, h + 2.4);
    ctx.fillStyle = couleur;
    ctx.fillRect(x, y, l * Math.max(0, Math.min(1, part)), h);
    return;
  }
  plat(ctx, boite(x - 1.2, y - 1.2, l + 2.4, h + 2.4, h), ENCRE, 0);
  const p = Math.max(0, Math.min(1, part));
  if (p <= 0) return;
  plat(ctx, boite(x, y, Math.max(h, l * p), h, h / 2), couleur, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + h / 2, y + h * 0.15, Math.max(0, l * p - h), h * 0.25);
}

// Dôme d'énergie à facettes autour de la base et du Nexus ; `part` = 0..1 de bouclier restant
export function dessinerBouclier(ctx, x, y, r, part) {
  ctx.save();
  const d = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
  d.addColorStop(0, 'rgba(90,190,255,0)');
  d.addColorStop(1, 'rgba(90,190,255,' + (0.1 + 0.25 * part) + ')');
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,230,255,' + (0.3 + 0.6 * part) + ')';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 + 0.5 * part) + ')';
  const a = frameCount * 0.025;
  for (const k of [0, Math.PI]) {
    ctx.beginPath();
    ctx.arc(x, y, r - 4, a + k, a + k + 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Interface ----------
// Panneau sombre arrondi avec ombre, liseré clair et cadre coloré facultatif
export function panneau(x, y, l, h, { accent = null, rayon = 8, alpha = 0.94, epais = 2 } = {}) {
  const ctx = drawingContext;
  ctx.save();
  plat(ctx, boite(x, y + 4, l, h, rayon), 'rgba(10,4,24,0.35)', 0);
  const d = ctx.createLinearGradient(0, y, 0, y + h);
  d.addColorStop(0, 'rgba(52,42,92,' + alpha + ')');
  d.addColorStop(1, 'rgba(24,18,48,' + alpha + ')');
  plat(ctx, boite(x, y, l, h, rayon), d, 0);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, l - 5, h - 5, Math.max(0, rayon - 2));
  ctx.stroke();
  ctx.lineWidth = accent ? epais : 2;
  ctx.strokeStyle = accent ? rgb(accent) : ENCRE;
  ctx.beginPath();
  ctx.roundRect(x, y, l, h, rayon);
  ctx.stroke();
  ctx.restore();
}

// Bouton « en relief » : il s'enfonce quand il est actif, s'allume au survol
export function bouton(x, y, l, h, { actif = false, survole = false, accent = [255, 205, 90], rayon = 7 } = {}) {
  const ctx = drawingContext;
  const relief = 4;
  const enfonce = actif ? 2 : 0;
  ctx.save();
  plat(ctx, boite(x, y + relief, l, h - relief + 2, rayon), '#120c26', 2);
  const d = ctx.createLinearGradient(0, y, 0, y + h);
  const base = actif ? teinter(accent, -0.45) : survole ? [92, 78, 150] : [64, 52, 110];
  d.addColorStop(0, rgb(teinter(base, 0.16)));
  d.addColorStop(1, rgb(teinter(base, -0.2)));
  plat(ctx, boite(x, y + enfonce, l, h - relief, rayon), d, 2);
  if (actif || survole) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rgb(accent, actif ? 1 : 0.7);
    ctx.beginPath();
    ctx.roundRect(x + 2, y + enfonce + 2, l - 4, h - relief - 4, rayon - 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Icônes du HUD, centrées en (x, y), de rayon r
export function iconePiece(x, y, r) {
  const ctx = drawingContext;
  ctx.save();
  volume(ctx, cercle(x, y, r), [250, 196, 50], x, y, r, 2);
  plat(ctx, boite(x - r * 0.18, y - r * 0.5, r * 0.36, r, 1), '#8a5a10', 0);
  ctx.restore();
}

export function iconeCoeur(x, y, r, couleur = [240, 80, 110]) {
  const ctx = drawingContext;
  ctx.save();
  volume(
    ctx,
    (c) => {
      c.moveTo(x, y + r);
      c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.35, x, y - r * 0.4);
      c.bezierCurveTo(x + r * 0.8, y - r * 1.35, x + r * 1.7, y - r * 0.1, x, y + r);
    },
    couleur, x, y, r, 2
  );
  ctx.restore();
}

export function iconeCrane(x, y, r) {
  const ctx = drawingContext;
  ctx.save();
  volume(ctx, cercle(x, y - r * 0.15, r * 0.9), [225, 215, 240], x, y, r, 2);
  plat(ctx, boite(x - r * 0.45, y + r * 0.45, r * 0.9, r * 0.5, 2), [225, 215, 240], 1.5);
  plat(ctx, cercle(x - r * 0.35, y - r * 0.1, r * 0.24), ENCRE, 0);
  plat(ctx, cercle(x + r * 0.35, y - r * 0.1, r * 0.24), ENCRE, 0);
  ctx.restore();
}

// Texte cerné d'encre (utilise la taille et l'alignement q5 en cours)
export function titre(texte, x, y, couleur, epaisseur = 2, alpha = 255) {
  noStroke();
  fill(28, 20, 51, alpha);
  for (let k = 0; k < 8; k++) text(texte, x + Math.cos((k * Math.PI) / 4) * epaisseur, y + Math.sin((k * Math.PI) / 4) * epaisseur);
  text(texte, x, y + epaisseur * 1.8);
  fill(couleur[0], couleur[1], couleur[2], alpha);
  text(texte, x, y);
}

// Médaillon rond (derrière une icône de tourelle, par exemple)
export function medaillon(x, y, r, couleur, alpha = 1) {
  const ctx = drawingContext;
  ctx.save();
  ctx.globalAlpha = alpha;
  volume(ctx, cercle(x, y + 1, r), [66, 56, 104], x, y, r, 2);
  ctx.beginPath();
  ctx.arc(x, y + 1, r - 3, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgb(couleur, 0.8);
  ctx.stroke();
  ctx.restore();
}
