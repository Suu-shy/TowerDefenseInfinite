import Qualite from './Qualite.js';
import Effets from './Effets.js';
import Base from './Base.js';
import Nexus from './Nexus.js';
import Tourelle from './Tourelle.js';
import Ennemi from './Ennemi.js';
import Projectile from './Projectile.js';
import Obus from './Obus.js';
import Eclair from './Eclair.js';
import ZoneDegats from './ZoneDegats.js';
import Onde from './Onde.js';
import Particule from './Particule.js';
import Soldat from './Soldat.js';
import TirNexus from './TirNexus.js';

// Rendu 3D optionnel (Three.js). Le jeu reste ENTIÈREMENT en 2D : la logique, les collisions et la souris
// travaillent toujours sur les coordonnées (x, y) du plan. Ce module ne fait que « refléter » chaque entité
// par un objet 3D (x -> X, y -> Z, la hauteur est l'axe Y) et dessiner la scène sur un canvas hors écran,
// que Jeu recopie ensuite sous l'interface 2D (HUD, menus). Three.js est chargé à la demande : hors ligne,
// le jeu reste simplement en 2D.
//
// Commandes : flèches (ou clic molette + glisser) = tourner / incliner la caméra ; molette, + et - = zoom ; 0 = recentrer.

const CLE = 'defendsLaBaseRendu3D';
const DISTANCE_BASE = 1250; // distance de la caméra à zoom x1
const INCLINAISON_DEFAUT = 0.95; // radians (~54°) : angle de vue par rapport au sol
const INCLINAISON_MIN = 0.35;
const INCLINAISON_MAX = 1.45;
const RAYON_MONDE = 2400;
const PALETTE_BASE = [[60, 200, 140], [90, 205, 120], [70, 190, 200], [110, 150, 235], [170, 130, 235], [235, 190, 80]];
const CHALEUR_MAX = 100;

let T = null; // module THREE (chargé à la demande)

// ---------- Petits utilitaires Three.js ----------
const caches = { geo: new Map(), mat: new Map() };

function couleur(c) {
  return new T.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace);
}

function geo(cle, fabrique) {
  if (!caches.geo.has(cle)) caches.geo.set(cle, fabrique());
  return caches.geo.get(cle);
}

function mat(c, { emi = 0, op = 1, rugueux = 0.8, metal = 0.05, double = false, additif = false } = {}) {
  const cle = [c.join(','), emi, op, rugueux, metal, double, additif].join('|');
  if (!caches.mat.has(cle)) {
    const m = new T.MeshStandardMaterial({ color: couleur(c), roughness: rugueux, metalness: metal });
    if (emi > 0) {
      m.emissive = couleur(c);
      m.emissiveIntensity = emi;
    }
    if (op < 1) {
      m.transparent = true;
      m.opacity = op;
      m.depthWrite = false;
    }
    if (double) m.side = T.DoubleSide;
    if (additif) m.blending = T.AdditiveBlending;
    caches.mat.set(cle, m);
  }
  return caches.mat.get(cle);
}

// Maille posée sur le sol (le bas à y = décalage)
function maille(g, m, x = 0, y = 0, z = 0, ombre = true) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = ombre;
  return o;
}

function sphere(r, c, opts, y = r) {
  return maille(geo('sph' + r.toFixed(1), () => new T.SphereGeometry(r, 20, 14)), mat(c, opts), 0, y, 0);
}

function boite(l, h, p, c, opts, y = h / 2) {
  return maille(geo(`box${l.toFixed(1)},${h.toFixed(1)},${p.toFixed(1)}`, () => new T.BoxGeometry(l, h, p)), mat(c, opts), 0, y, 0);
}

function cylindre(rHaut, rBas, h, seg, c, opts, y = h / 2) {
  return maille(geo(`cyl${rHaut.toFixed(1)},${rBas.toFixed(1)},${h.toFixed(1)},${seg}`, () => new T.CylinderGeometry(rHaut, rBas, h, seg)), mat(c, opts), 0, y, 0);
}

function tore(r, epaisseur, c, opts, y = 0) {
  const o = maille(geo(`tor${r.toFixed(1)},${epaisseur.toFixed(1)}`, () => new T.TorusGeometry(r, epaisseur, 8, 40)), mat(c, opts), 0, y, 0, false);
  o.rotation.x = Math.PI / 2;
  return o;
}

// Barre de vie : deux rectangles face caméra (ancrés à gauche pour que scale.x suive la vie)
function creerBarre(largeur) {
  const g = geo('barre', () => new T.PlaneGeometry(1, 1).translate(0.5, 0, 0));
  const fond = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x3c3c3c, depthTest: false, transparent: true }));
  const plein = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x50dc64, depthTest: false, transparent: true }));
  fond.scale.set(largeur, 4.5, 1);
  plein.scale.set(largeur, 4.5, 1);
  fond.position.x = -largeur / 2;
  plein.position.x = -largeur / 2;
  plein.position.z = 0.1;
  fond.renderOrder = 20;
  plein.renderOrder = 21;
  const groupe = new T.Group();
  groupe.add(fond, plein);
  groupe.userData = { plein, largeur };
  return groupe;
}

// ---------- Modèles ----------
function modeleTourelle(t) {
  const g = new T.Group();
  const c = t.couleur;
  const sombre = c.map((v) => v * 0.55);
  const L = t.longueur;
  const W = t.largeur;
  // socle : prisme triangulaire dont la pointe regarde vers +X (la direction de tir)
  const socle = cylindre(1, 1, 9, 3, sombre, { rugueux: 0.6 });
  socle.geometry = geo('socle', () => new T.CylinderGeometry(1, 1, 9, 3).rotateY(Math.PI / 2));
  socle.scale.set(L / 1.5, 1, W / Math.sqrt(3));
  g.add(socle);

  const nom = t.nom.toLowerCase();
  const tete = new T.Group(); // partie qui chauffe (matériau cloné par tourelle quand elle surchauffe)
  tete.position.y = 9;
  if (nom.includes('sniper')) {
    tete.add(boite(L * 0.5, 7, W * 0.4, c, {}, 3.5));
    const canon = cylindre(2, 2.4, L * 1.5, 10, c, { metal: 0.4 });
    canon.rotation.z = Math.PI / 2;
    canon.position.set(L * 0.5, 6, 0);
    tete.add(canon);
  } else if (nom.includes('rafale')) {
    tete.add(boite(L * 0.55, 8, W * 0.6, c, {}, 4));
    for (const dz of [-4, 0, 4]) {
      const canon = cylindre(1.6, 1.6, L * 0.75, 8, c, { metal: 0.4 });
      canon.rotation.z = Math.PI / 2;
      canon.position.set(L * 0.45, 6, dz);
      tete.add(canon);
    }
  } else if (nom.includes('mortier')) {
    tete.add(cylindre(W * 0.45, W * 0.55, 8, 12, c, {}));
    const canon = cylindre(5, 6.5, L * 0.9, 12, c, { metal: 0.3 });
    canon.rotation.z = -Math.PI / 2 + 0.9; // tube relevé vers le ciel
    canon.position.set(L * 0.15, 15, 0);
    tete.add(canon);
  } else if (nom.includes('foudre')) {
    tete.add(cylindre(2, W * 0.4, 18, 10, c, { metal: 0.3 }));
    tete.add(sphere(5, c, { emi: 1.4 }, 22));
    tete.add(tore(8, 1, c, { emi: 1 }, 14));
  } else if (nom.includes('nova')) {
    tete.add(cylindre(W * 0.3, W * 0.4, 6, 14, c, {}));
    tete.add(sphere(7, c, { emi: 1.6 }, 15));
    tete.add(tore(13, 1.6, c, { emi: 1.2 }, 15));
  } else if (nom.includes('braise')) {
    tete.add(cylindre(W * 0.5, W * 0.35, 8, 10, sombre, {}));
    tete.add(maille(geo('flamme', () => new T.ConeGeometry(7, 20, 10)), mat(c, { emi: 1.8, op: 0.9 }), 0, 18, 0, false));
  } else if (nom.includes('cryo')) {
    tete.add(maille(geo('cristal', () => new T.OctahedronGeometry(9)), mat(c, { emi: 1.1, op: 0.9, metal: 0.3 }), 0, 15, 0));
  } else {
    tete.add(boite(L * 0.5, 8, W * 0.6, c, {}, 4));
    const canon = cylindre(3, 3.4, L * 0.95, 10, c, { metal: 0.35 });
    canon.rotation.z = Math.PI / 2;
    canon.position.set(L * 0.45, 6, 0);
    tete.add(canon);
  }
  g.add(tete);
  g.userData.tete = tete;

  const pastilles = new T.Group(); // une pastille par niveau d'amélioration
  pastilles.position.set(-L * 0.35, 9, 0);
  g.add(pastilles);
  g.userData.pastilles = pastilles;
  g.userData.halo = null;
  g.userData.niveauAffiche = -1;
  return g;
}

function majTourelle(rec, t) {
  const g = rec.objet;
  g.position.set(t.x, 0, t.y);
  g.rotation.y = -t.angle;

  if (g.userData.niveauAffiche !== t.niveau) {
    g.userData.niveauAffiche = t.niveau;
    const p = g.userData.pastilles;
    p.clear();
    for (let i = 0; i < t.niveau; i++) {
      const s = sphere(1.7, [255, 235, 140], { emi: 0.8 }, 0);
      s.position.set(0, 0, (i - (t.niveau - 1) / 2) * 4.2);
      p.add(s);
    }
  }
  // élite : anneau doré au pied de la tourelle
  if (t.estElite && !g.userData.elite) {
    g.userData.elite = tore(Math.max(t.longueur, t.largeur) * 0.9, 1.4, [255, 215, 80], { emi: 1.2 }, 2);
    g.add(g.userData.elite);
  }
  // surcharge : halo pulsant
  if (t.surcharge && !g.userData.halo) {
    g.userData.halo = tore(Math.max(t.longueur, t.largeur) * 1.25, 1.8, t.couleur, { emi: 1.6, op: 0.8 }, 3);
    g.add(g.userData.halo);
  }
  if (g.userData.halo) {
    g.userData.halo.visible = t.surcharge;
    g.userData.halo.scale.setScalar(1 + 0.12 * Math.sin(Date.now() * 0.012));
  }
  // chaleur (Monde 2) : la tête rougeoie
  if (t.chaleurParTir > 0) {
    if (!g.userData.chaude) {
      g.userData.chaude = true;
      g.userData.tete.traverse((o) => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.emissive = new T.Color(0xff3010);
        }
      });
    }
    const part = t.estSurchauffee ? 1 : Math.min(1, t.chaleur / CHALEUR_MAX);
    g.userData.tete.traverse((o) => {
      if (o.isMesh) o.material.emissiveIntensity = part * (t.estSurchauffee ? 2 + Math.sin(Date.now() * 0.03) : 1.2);
    });
  }
}

function modeleBase(b) {
  const g = new T.Group();
  if (b instanceof Nexus) {
    g.add(cylindre(b.rayon * 1.05, b.rayon * 1.25, 8, 8, [50, 40, 90], { rugueux: 0.5 }));
    const cristal = maille(geo('nexus', () => new T.IcosahedronGeometry(b.rayon * 0.8, 0)), mat([190, 140, 255], { emi: 1.3, metal: 0.4 }), 0, b.rayon * 1.3, 0);
    g.add(cristal);
    g.userData.cristal = cristal;
    g.add(tore(b.rayon * 1.05, 1.5, [190, 140, 255], { emi: 1.4 }, 10));
  } else {
    const corps = cylindre(b.rayon * 0.95, b.rayon * 1.1, 24, 20, PALETTE_BASE[0], { rugueux: 0.55, metal: 0.15 });
    g.add(corps);
    g.userData.corps = corps;
    const tourelle = new T.Group();
    tourelle.position.y = 24;
    tourelle.add(cylindre(b.rayon * 0.5, b.rayon * 0.6, 8, 16, [70, 80, 90], {}));
    const canon = cylindre(3.6, 4, b.rayon * 1.5, 12, [90, 100, 115], { metal: 0.5 });
    canon.rotation.z = Math.PI / 2;
    canon.position.set(b.rayon * 0.7, 6, 0);
    tourelle.add(canon);
    g.add(tourelle);
    g.userData.tourelle = tourelle;
    const canon2 = tourelle.clone();
    canon2.visible = false;
    canon2.position.y = 24;
    g.add(canon2);
    g.userData.tourelle2 = canon2;
    g.userData.niveau = -1;
  }
  const bouclier = maille(geo('bouclier', () => new T.SphereGeometry(1, 24, 16)), mat([120, 190, 255], { op: 0.22, emi: 0.6 }), 0, 12, 0, false);
  bouclier.scale.setScalar(b.rayon * 1.35);
  bouclier.visible = false;
  g.add(bouclier);
  g.userData.bouclier = bouclier;
  return g;
}

function majBase(rec, b) {
  const g = rec.objet;
  g.position.set(b.x, 0, b.y);
  if (b instanceof Nexus) {
    g.userData.cristal.rotation.y += 0.02;
    g.userData.cristal.position.y = b.rayon * 1.3 + 4 * Math.sin(Date.now() * 0.003);
  } else {
    g.userData.tourelle.rotation.y = -b.angle;
    if (g.userData.niveau !== b.niveau) {
      g.userData.niveau = b.niveau;
      g.userData.corps.material = mat(PALETTE_BASE[Math.min(b.niveau, PALETTE_BASE.length - 1)], { rugueux: 0.55, metal: 0.15 });
      g.userData.tourelle2.visible = b.niveau >= 4;
    }
    g.userData.tourelle2.rotation.y = -(b.angle2 ?? b.angle);
  }
  g.userData.bouclier.visible = (b.bouclier ?? 0) > 0;
}

// Ennemis : une fabrique par classe (formes et couleurs reprises de leur afficher() 2D)
const ENNEMIS = {
  Ennemi1: (r) => [sphere(r, [235, 80, 80], { emi: 0.15 })],
  Ennemi2: (r) => [boite(r * 2, r * 2, r * 2, [240, 150, 50])],
  Ennemi3: (r) => [maille(geo('cone3', () => new T.ConeGeometry(1, 2.4, 3).rotateZ(-Math.PI / 2)), mat([235, 220, 70], { emi: 0.2 }), 0, r * 0.9, 0)].map((o) => (o.scale.setScalar(r), o)),
  Ennemi4: (r) => [boite(r * 2, r * 1.6, r * 2, [130, 140, 160], { metal: 0.5 }), boite(r * 1.1, r * 0.6, r * 1.1, [60, 70, 90], {}, r * 1.9)],
  Boss: (r) => [sphere(r, [150, 40, 70]), sphere(r * 0.65, [255, 90, 110], { emi: 1 }, r * 1.1), sphere(r * 0.3, [25, 10, 20], {}, r * 1.55)],
  Titan: (r) => [sphere(r, [70, 20, 50]), sphere(r * 0.8, [150, 40, 70]), sphere(r * 0.45, [255, 215, 80], { emi: 1.2 }, r * 1.3), tore(r * 1.15, 2.4, [255, 215, 80], { emi: 1.2 }, r)],
  Rampant: (r) => [boite(r * 1.5, r * 1.3, r * 1.5, [200, 50, 40], { emi: 0.2 })],
  Colosse: (r) => [cylindre(r, r, r * 1.6, 6, [85, 80, 85], { rugueux: 0.9 }), sphere(r * 0.45, [255, 150, 30], { emi: 1.5 }, r * 1.7)],
  Golem: (r) => [sphere(r, [60, 45, 45], { rugueux: 1 }), sphere(r * 0.6, [255, 100, 30], { emi: 1.3 }, r * 1.45), sphere(r * 0.25, [255, 220, 120], { emi: 2 }, r * 1.9)],
  CoeurVolcan: (r) => [sphere(r, [60, 30, 30]), sphere(r * 0.7, [255, 100, 30], { emi: 1.4 }, r * 1.3), sphere(r * 1.4, [255, 90, 30], { emi: 0.8, op: 0.25 }, r), sphere(r * 0.35, [255, 230, 140], { emi: 2 }, r * 1.7)],
  Glitch: (r) => [boite(r * 1.6, r * 1.6, r * 1.6, [80, 235, 235], { emi: 0.7 }), boite(r * 1.8, r * 1.8, r * 1.8, [255, 60, 200], { emi: 0.8, op: 0.4 })],
  Bloc: (r) => [boite(r * 2, r * 1.8, r * 2, [70, 55, 120]), boite(r * 1.24, r * 0.5, r * 1.24, [125, 100, 200], { emi: 0.3 }, r * 2.0), boite(r * 0.5, r * 0.3, r * 0.5, [30, 22, 60], {}, r * 2.3)],
  Artilleur: (r) => [cylindre(0.05, r * 1.2, r * 2, 3, [215, 105, 50], {}), sphere(r * 0.35, [255, 200, 100], { emi: 1 }, r * 1.2)],
  Essaim: (r) => [sphere(r, [70, 190, 110]), ...[0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    const s = sphere(r * 0.3, [150, 240, 160], { emi: 0.5 }, r * 1.1);
    s.position.x = Math.cos(a) * r * 0.9;
    s.position.z = Math.sin(a) * r * 0.9;
    return s;
  })],
  Gardien: (r) => [cylindre(r, r, r * 1.2, 8, [55, 45, 95], { rugueux: 0.6 }), cylindre(r * 0.65, r * 0.65, r * 0.4, 8, [125, 100, 220], { emi: 0.4 }, r * 1.4), sphere(r * 0.3, [255, 80, 200], { emi: 1.6 }, r * 1.9)],
  Architecte: (r) => [0, 1, 2].map((k) => boite(r * (2 - k * 0.5), r * 0.5, r * (2 - k * 0.5), [90 + 40 * k, 60, 150 + 30 * k], { emi: 0.4 }, r * (0.25 + k * 0.55))).concat([sphere(r * 0.35, [255, 230, 250], { emi: 2 }, r * 2.1)]),
  Regenerant: (r) => [sphere(r, [45, 150, 85]), boite(r * 0.4, r * 1.3, r * 0.4, [210, 255, 220], { emi: 0.7 }, r), boite(r * 1.3, r * 0.4, r * 0.4, [210, 255, 220], { emi: 0.7 }, r)],
  Fantome: (r) => [sphere(r, [200, 190, 255], { op: 0.65, emi: 0.5 }, r * 1.2), cylindre(r, r, r * 1.1, 14, [200, 190, 255], { op: 0.65, emi: 0.5 }, r * 0.65)],
};

function modeleEnnemi(e) {
  const g = new T.Group();
  const fabrique = ENNEMIS[e.constructor.name] ?? ((r) => [sphere(r, [170, 170, 170])]);
  for (const o of fabrique(e.rayon)) g.add(o);
  const barre = creerBarre(e.rayon * 2);
  barre.position.y = e.rayon * 2 + 11;
  g.add(barre);
  g.userData.barre = barre;
  g.userData.vole = e.constructor.name === 'Fantome';
  return g;
}

function majEnnemi(rec, e, camera) {
  const g = rec.objet;
  const b = g.userData.barre;
  g.position.set(e.x, g.userData.vole ? 6 + 3 * Math.sin(Date.now() * 0.004 + e.x) : 0, e.y);
  if (e.constructor.name === 'Ennemi3' || e.constructor.name === 'Artilleur') g.rotation.y = -Math.atan2(e.vy || 0, e.vx || 1);
  b.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion); // la barre fait toujours face à la caméra
  const part = Math.max(0, Math.min(1, e.pv / e.pvMax));
  const plein = b.userData.plein;
  plein.scale.x = b.userData.largeur * part;
  plein.material.color.setHex(e.estMarque ? 0xffe678 : 0x50dc64);
}

// ---------- Décor ----------
const DECOR = {
  arbre: { parts: [{ g: () => new T.CylinderGeometry(3, 4, 26, 6), y: 13, c: [96, 66, 40] }, { g: () => new T.ConeGeometry(18, 56, 8), y: 52, c: [40, 130, 60] }], t: 1 },
  rocher: { parts: [{ g: () => new T.DodecahedronGeometry(1, 0), y: 0.6, c: [120, 120, 126] }], t: 22, plat: 0.7 },
  buisson: { parts: [{ g: () => new T.SphereGeometry(1, 10, 8), y: 0.3, c: [60, 150, 70] }], t: 14, plat: 0.6 },
  etang: { parts: [{ g: () => new T.CylinderGeometry(1, 1, 1, 20), y: 0.5, c: [60, 120, 190], emi: 0.2 }], t: 36, plat: 0.02 },
  cratere: { parts: [{ g: () => new T.CylinderGeometry(1, 1.3, 1, 20), y: 0.5, c: [255, 100, 30], emi: 0.6 }], t: 38, plat: 0.02 },
  flaque: { parts: [{ g: () => new T.CylinderGeometry(1, 1, 1, 18), y: 0.5, c: [255, 110, 30], emi: 0.9 }], t: 26, plat: 0.02 },
  pointe: { parts: [{ g: () => new T.ConeGeometry(1, 3, 5), y: 1.5, c: [50, 30, 30] }], t: 14 },
  noeud: { parts: [{ g: () => new T.SphereGeometry(1, 8, 6), y: 1, c: [80, 235, 235], emi: 1 }], t: 4 },
  puce: { parts: [{ g: () => new T.BoxGeometry(2, 0.12, 1.5), y: 0.1, c: [40, 50, 80], emi: 0.15 }], t: 26 },
  anneau: { parts: [{ g: () => new T.TorusGeometry(1, 0.05, 6, 30).rotateX(Math.PI / 2), y: 0.1, c: [80, 235, 235], emi: 1 }], t: 60 },
};

function construireDecor(decor) {
  const groupe = new T.Group();
  const parType = new Map();
  for (const e of decor.elements) {
    if (!DECOR[e.type] || e.rang < 1 || Math.hypot(e.x, e.y) > 1900) continue;
    if (!parType.has(e.type)) parType.set(e.type, []);
    parType.get(e.type).push(e);
  }
  const m4 = new T.Matrix4();
  const q = new T.Quaternion();
  const v = new T.Vector3();
  const s = new T.Vector3();
  for (const [type, liste] of parType) {
    const def = DECOR[type];
    for (const part of def.parts) {
      const im = new T.InstancedMesh(part.g(), mat(part.c, { emi: part.emi ?? 0, rugueux: 0.9 }), liste.length);
      im.castShadow = !def.plat || def.plat > 0.1;
      liste.forEach((e, i) => {
        const taille = def.t * e.t;
        const hauteur = def.plat ? taille * def.plat : taille;
        q.setFromAxisAngle(new T.Vector3(0, 1, 0), e.a);
        if (type === 'arbre') s.set(e.t, e.t, e.t);
        else if (type === 'puce') s.set(taille, taille, taille);
        else s.set(taille, hauteur, taille);
        v.set(e.x, part.y * (type === 'arbre' ? e.t : s.y), e.y);
        m4.compose(v, q, s);
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
      groupe.add(im);
    }
  }
  return groupe;
}

// ---------- Gestionnaire ----------
class GestionRendu3D {
  actif = false;
  chargement = false;
  erreur = null;
  textes = []; // textes flottants (particules « +N $ ») que Jeu dessine en 2D par-dessus
  fabriqueRenderer = null; // injectable (tests)

  azimut = 0;
  inclinaison = INCLINAISON_DEFAUT;
  #renderer = null;
  #scene = null;
  #camera = null;
  #soleil = null;
  #hemi = null;
  #sol = null;
  #grille = null;
  #decorCourant = null;
  #decor3D = null;
  #entites = new Map();
  #effets = []; // explosions en cours
  #style = 'plaine';
  #pool = { anneaux: [], disques: [], portees: [] };
  #fantome = null;
  #fantomeModele = null;
  #plan = null;
  #rayon = null;
  #pointeur = { x: 0, y: 0, cle: '' };
  #touches = new Set();
  #versionCamera = 0;
  #taille = '';
  #vec = null;

  constructor() {
    try {
      this.#veutActif = localStorage.getItem(CLE) === '1';
    } catch {}
  }

  #veutActif = false;

  // Appelé au démarrage : réactive la 3D si le joueur l'avait choisie
  async restaurer() {
    if (this.#veutActif) await this.activer();
  }

  async activer() {
    if (this.actif || this.chargement) return this.actif;
    this.chargement = true;
    this.erreur = null;
    try {
      if (!T) T = await import('three');
      if (!this.#renderer) this.#initialiser();
      this.actif = true;
      this.#memoriser(true);
    } catch (e) {
      console.error('Rendu 3D indisponible :', e);
      this.erreur = 'Rendu 3D indisponible (Three.js n\'a pas pu être chargé)';
      this.actif = false;
    }
    this.chargement = false;
    return this.actif;
  }

  desactiver() {
    this.actif = false;
    this.#memoriser(false);
  }

  basculer() {
    if (this.actif) this.desactiver();
    else this.activer();
  }

  #memoriser(v) {
    try {
      localStorage.setItem(CLE, v ? '1' : '0');
    } catch {}
  }

  get libelle() {
    return this.chargement ? 'CHARGEMENT…' : this.actif ? '3D' : '2D';
  }

  reinitialiserCamera() {
    this.azimut = 0;
    this.inclinaison = INCLINAISON_DEFAUT;
  }

  #initialiser() {
    this.#renderer = this.fabriqueRenderer ? this.fabriqueRenderer() : new T.WebGLRenderer({ antialias: true });
    this.#renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.#scene = new T.Scene();
    this.#camera = new T.PerspectiveCamera(45, 1, 20, 9000);
    this.#hemi = new T.HemisphereLight(0xffffff, 0x445544, 1.0);
    this.#scene.add(this.#hemi);
    this.#soleil = new T.DirectionalLight(0xffffff, 1.6);
    this.#soleil.position.set(450, 800, 350);
    this.#soleil.shadow.mapSize.set(2048, 2048);
    const ombre = this.#soleil.shadow.camera;
    ombre.left = -900;
    ombre.right = 900;
    ombre.top = 900;
    ombre.bottom = -900;
    ombre.near = 100;
    ombre.far = 2500;
    this.#scene.add(this.#soleil);
    this.#sol = new T.Mesh(new T.CircleGeometry(RAYON_MONDE, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: 1 }));
    this.#sol.receiveShadow = true;
    this.#scene.add(this.#sol);
    this.#plan = new T.Plane(new T.Vector3(0, 1, 0), -6); // plan de visée : un peu au-dessus du sol
    this.#rayon = new T.Raycaster();
    this.#vec = new T.Vector3();
    this.#fantomeModele = null;

    window.addEventListener('keydown', (e) => {
      if (e.key.startsWith('Arrow')) this.#touches.add(e.key);
    });
    window.addEventListener('keyup', (e) => this.#touches.delete(e.key));
    window.addEventListener('blur', () => this.#touches.clear());
    window.addEventListener('mousedown', (e) => {
      if (this.actif && e.button === 1) e.preventDefault(); // clic molette : pas de défilement automatique
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.actif || !(e.buttons & 4)) return;
      this.azimut -= e.movementX * 0.005;
      this.inclinaison = Math.max(INCLINAISON_MIN, Math.min(INCLINAISON_MAX, this.inclinaison + e.movementY * 0.004));
    });
  }

  // ---------- Scène ----------
  #appliquerMonde(jeu) {
    const [r, g, b] = jeu.config.fond;
    const fond = couleur([r, g, b]);
    this.#scene.background = fond.clone().multiplyScalar(0.7);
    this.#scene.fog = new T.Fog(fond.clone().multiplyScalar(0.7), 1500, 4200);
    this.#sol.material.color = fond.clone().multiplyScalar(1.05);
    const style = jeu.decor.style;
    this.#style = style;
    this.#soleil.color.set(style === 'volcan' ? 0xffb080 : style === 'nexus' ? 0xa0b8ff : 0xffffff);
    this.#hemi.color.set(style === 'volcan' ? 0xff9966 : style === 'nexus' ? 0x8899ff : 0xffffff);
    this.#hemi.groundColor.copy(fond.clone().multiplyScalar(0.6));
    if (this.#grille) {
      this.#scene.remove(this.#grille);
      this.#grille = null;
    }
    if (style === 'nexus' || style === 'multivers') {
      this.#grille = new T.GridHelper(RAYON_MONDE * 1.6, 64, 0x50ebeb, 0x50ebeb);
      this.#grille.position.y = 0.3;
      this.#grille.material.transparent = true;
      this.#grille.material.opacity = 0.18;
      this.#scene.add(this.#grille);
    }
    if (this.#decor3D) {
      this.#scene.remove(this.#decor3D);
      this.#decor3D.traverse((o) => o.isInstancedMesh && o.dispose());
    }
    this.#decor3D = construireDecor(jeu.decor);
    this.#scene.add(this.#decor3D);
    this.#decorCourant = jeu.decor;
    // les anciennes entités appartiennent à la partie précédente
    for (const rec of this.#entites.values()) {
      if (!rec) continue;
      this.#scene.remove(rec.objet);
      rec.objet.userData.nettoyer?.();
    }
    this.#entites.clear();
    for (const f of this.#effets) this.#scene.remove(f.groupe);
    this.#effets.length = 0;
  }

  #creer(e) {
    if (e instanceof Base || e instanceof Nexus) {
      const objet = modeleBase(e);
      const barre = creerBarre(e.rayon * 2.2);
      barre.position.y = (e instanceof Nexus ? e.rayon * 2.6 : 52) + 8;
      objet.add(barre);
      objet.userData.barre = barre;
      return { objet, maj: (rec, x, cam) => (majBase(rec, x), this.#majBarre(rec, x, cam)) };
    }
    if (e instanceof Tourelle) return { objet: modeleTourelle(e), maj: (rec, x) => majTourelle(rec, x) };
    if (e instanceof Ennemi) return { objet: modeleEnnemi(e), maj: (rec, x, cam) => majEnnemi(rec, x, cam) };
    if (e instanceof Soldat) {
      const objet = new T.Group();
      objet.add(cylindre(3.5, 4.5, 12, 8, [90, 120, 200], {}));
      objet.add(sphere(3.6, [255, 225, 170], {}, 15));
      return { objet, maj: (rec, x) => rec.objet.position.set(x.x, 0, x.y) };
    }
    if (e instanceof Obus) return this.#creerObus();
    if (e.constructor.name === 'TirEnnemi') {
      const objet = sphere(5, [255, 160, 70], { emi: 2 }, 0);
      objet.castShadow = false;
      return { objet, maj: (rec, x) => rec.objet.position.set(x.x, 14, x.y) };
    }
    if (e instanceof Projectile || e instanceof TirNexus) {
      const objet = sphere(Math.max(2.5, e.rayon), e.couleur ?? [255, 225, 90], { emi: 2 }, 0);
      objet.castShadow = false;
      return { objet, maj: (rec, x) => rec.objet.position.set(x.x, 14, x.y) };
    }
    if (e instanceof Eclair) {
      const pts = e.trace.map((p) => new T.Vector3(p.x, 18, p.y));
      const ligne = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: couleur(e.couleur), transparent: true, opacity: 0.95, blending: T.AdditiveBlending }));
      const coeur = new T.Line(ligne.geometry, new T.LineBasicMaterial({ color: 0xffffff }));
      coeur.position.y = 0.6;
      ligne.add(coeur);
      ligne.userData.statique = true;
      return { objet: ligne, maj: () => {} };
    }
    if (e instanceof ZoneDegats) {
      const objet = new T.Group();
      const disque = maille(geo('zone', () => new T.CylinderGeometry(1, 1, 1, 28)), mat([255, 140, 40], { emi: 1, op: 0.35 }), 0, 0.8, 0, false);
      disque.scale.set(e.rayon, 1, e.rayon);
      objet.add(disque);
      objet.add(tore(e.rayon, 1.6, [255, 190, 80], { emi: 1.3 }, 1.5));
      return { objet, maj: (rec, x) => rec.objet.position.set(x.x, 0, x.y) };
    }
    if (e instanceof Onde) {
      const anneau = tore(1, 1, e.couleur, { emi: 1.6, op: 0.9 }, 6);
      anneau.material = anneau.material.clone();
      return {
        objet: anneau,
        maj: (rec, x) => {
          const t = x.progression;
          const r = x.portee * (0.2 + 0.8 * t);
          rec.objet.position.set(x.x, 6, x.y);
          rec.objet.scale.set(r, r, 6 * (1 - t) + 1.5);
          rec.objet.material.opacity = 1 - t;
        },
      };
    }
    if (e instanceof Particule) {
      if (e.texte !== null) return { objet: new T.Group(), maj: () => {}, texte: true };
      const objet = sphere(e.rayon, e.couleur, { emi: 1.6 }, 0);
      objet.castShadow = false;
      return { objet, maj: (rec, x) => (rec.objet.position.set(x.x, 8 + (1 - x.vie) * 14, x.y), rec.objet.scale.setScalar(0.4 + x.vie * 0.6)) };
    }
    return null;
  }

  // Frappe orbitale de la base : lueur de charge -> faisceau blanc vers le ciel + éclat dans le ciel
  // -> repère d'impact -> la boule retombe du ciel. L'explosion finale est déclenchée quand l'obus disparaît.
  #creerObus() {
    const objet = new T.Group();
    const additif = (hex) => new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const gSphere = geo('sph1', () => new T.SphereGeometry(1, 20, 14));
    const gFaisceau = geo('faisceau', () => new T.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0));
    const piece = (g, hex) => {
      const m = new T.Mesh(g, additif(hex));
      m.visible = false;
      m.frustumCulled = false;
      objet.add(m);
      return m;
    };
    const p = {
      lueur: piece(gSphere, 0xffffff),
      faisceau: piece(gFaisceau, 0xffffff),
      eclat: piece(gSphere, 0xfff2cc),
      ondeCiel: piece(geo('ondeCiel', () => new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2)), 0xffffff),
      cible: piece(geo('cibleObus', () => new T.RingGeometry(0.97, 1, 64).rotateX(-Math.PI / 2)), 0xffffff),
      boule: piece(gSphere, 0xffffff),
      halo: piece(gSphere, 0xffd9a0),
      trainee: piece(gFaisceau, 0xffe9c4),
    };
    const { CHARGE, MONTEE, EN_L_AIR, CHUTE } = Obus.PHASES;
    const HAUT = 1800; // hauteur du faisceau (il sort de l'écran)
    const HAUT_ECLAT = 650; // hauteur de l'éclat dans le ciel (visible à l'écran)
    const MUSEAU = 32; // hauteur du canon de la base
    const regler = (m, vis, op) => {
      m.visible = vis;
      if (vis) m.material.opacity = Math.max(0, Math.min(1, op));
    };
    const colonne = (m, x, y0, y1, z, rayon) => {
      m.position.set(x, y0, z);
      m.scale.set(rayon, Math.max(1, y1 - y0), rayon);
    };
    return {
      objet,
      maj: (rec, o) => {
        const t = o.age;
        for (const m of Object.values(p)) m.visible = false;
        const ps = Math.sin(t * 0.5) ** 2;
        // 1) charge : la lueur grossit sur la base
        if (t < CHARGE) {
          const k = t / CHARGE;
          p.lueur.position.set(o.departX, MUSEAU, o.departY);
          p.lueur.scale.setScalar(10 + 26 * k);
          regler(p.lueur, true, 0.2 + 0.6 * k);
        }
        // 2) montée : faisceau blanc + éclat dans le ciel
        else if (t < CHARGE + MONTEE) {
          const k = (t - CHARGE) / MONTEE;
          p.lueur.position.set(o.departX, MUSEAU, o.departY);
          p.lueur.scale.setScalar(34);
          regler(p.lueur, true, 0.9);
          colonne(p.faisceau, o.departX, MUSEAU, MUSEAU + HAUT * k, o.departY, 5);
          regler(p.faisceau, true, 1);
          if (k > 0.3) {
            const f = (k - 0.3) / 0.7; // le faisceau perce le ciel : gros éclat + onde
            p.eclat.position.set(o.departX, HAUT_ECLAT, o.departY);
            p.eclat.scale.setScalar(30 + 90 * f);
            regler(p.eclat, true, 0.5 + 0.5 * f);
            p.ondeCiel.position.set(o.departX, HAUT_ECLAT, o.departY);
            p.ondeCiel.scale.setScalar(40 + 220 * f);
            regler(p.ondeCiel, true, 0.9 * (1 - f * 0.5));
          }
        }
        // 3) en l'air : l'éclat et le faisceau s'estompent, le repère d'impact apparaît
        else if (t < CHARGE + MONTEE + EN_L_AIR) {
          const k = (t - CHARGE - MONTEE) / EN_L_AIR;
          if (k < 0.5) {
            const fondu = 1 - k / 0.5;
            colonne(p.faisceau, o.departX, MUSEAU, MUSEAU + HAUT, o.departY, 4 * fondu + 1);
            regler(p.faisceau, true, fondu);
            p.eclat.position.set(o.departX, HAUT_ECLAT, o.departY);
            p.eclat.scale.setScalar(120 + 80 * k);
            regler(p.eclat, true, fondu * (0.75 + 0.25 * Math.sin(t * 1.3)));
            p.ondeCiel.position.set(o.departX, HAUT_ECLAT, o.departY);
            p.ondeCiel.scale.setScalar(260 + 200 * k);
            regler(p.ondeCiel, true, 0.45 * fondu);
          }
        }
        // 4) chute : la boule incandescente retombe du ciel (elle accélère) avec sa traînée
        else {
          const k = (t - CHARGE - MONTEE - EN_L_AIR) / CHUTE;
          const tete = 10 + HAUT * (1 - k * k);
          p.boule.position.set(o.cibleX, tete, o.cibleY);
          p.boule.scale.setScalar(13 + 7 * k);
          regler(p.boule, true, 1);
          p.halo.position.copy(p.boule.position);
          p.halo.scale.setScalar(30 + 16 * k);
          regler(p.halo, true, 0.5);
          colonne(p.trainee, o.cibleX, tete, tete + 550, o.cibleY, 7 + 4 * k);
          regler(p.trainee, true, 0.55);
        }
        // repère d'impact, dès que l'obus est en l'air
        if (t >= CHARGE + MONTEE) {
          const q = Math.min(1, (t - CHARGE - MONTEE) / (EN_L_AIR + CHUTE));
          p.cible.position.set(o.cibleX, 1.6, o.cibleY);
          p.cible.scale.setScalar(ZoneDegats.RAYON * (0.5 + 0.5 * q));
          regler(p.cible, true, 0.3 + 0.5 * ps);
        }
      },
    };
  }

  // Petite explosion : boule de feu, point blanc, onde de choc au sol et étincelles
  #explosion(x, y, taille, c = [255, 170, 60], longue = false) {
    if (this.#effets.length > 70) return;
    const duree = longue ? 40 : 26;
    const additif = (couleurRGB) => new T.MeshBasicMaterial({ color: couleur(couleurRGB), transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const groupe = new T.Group();
    groupe.position.set(x, 0, y);
    const gSphere = geo('sph1', () => new T.SphereGeometry(1, 16, 12));
    const boule = new T.Mesh(gSphere, additif(c));
    const coeur = new T.Mesh(gSphere, additif([255, 255, 240]));
    const onde = new T.Mesh(geo('ondeSol', () => new T.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2)), additif([255, 230, 180]));
    onde.position.y = 1.5;
    groupe.add(boule, coeur, onde);
    const matEtincelle = additif([255, 220, 140]);
    const etincelles = [];
    const nb = Math.max(3, Math.round(Qualite.particules(longue ? 14 : 8)));
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + Math.random();
      const v = (0.5 + Math.random()) * taille * 0.07;
      const m = new T.Mesh(gSphere, matEtincelle);
      m.scale.setScalar(Math.max(1.4, taille * 0.07));
      groupe.add(m);
      etincelles.push({ m, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (0.6 + Math.random()) * taille * 0.09 });
    }
    this.#scene.add(groupe);
    this.#effets.push({ groupe, age: 0, duree, taille, boule, coeur, onde, etincelles, matEtincelle });
  }

  #majEffets(avancer) {
    for (let i = this.#effets.length - 1; i >= 0; i--) {
      const f = this.#effets[i];
      if (avancer) f.age++;
      const p = f.age / f.duree;
      if (p >= 1) {
        this.#scene.remove(f.groupe);
        for (const m of [f.boule, f.coeur, f.onde]) m.material.dispose();
        f.matEtincelle.dispose();
        this.#effets.splice(i, 1);
        continue;
      }
      const sortie = 1 - (1 - p) ** 3; // démarre vite, ralentit
      f.boule.position.y = f.taille * (0.35 + 0.35 * sortie);
      f.boule.scale.setScalar(f.taille * (0.3 + 0.8 * sortie));
      f.boule.material.opacity = (1 - p) ** 1.4;
      const c = Math.max(0, 1 - p * 3);
      f.coeur.position.y = f.boule.position.y;
      f.coeur.scale.setScalar(f.taille * 0.55 * (0.4 + c));
      f.coeur.material.opacity = c;
      f.onde.scale.setScalar(f.taille * (0.5 + 1.6 * sortie));
      f.onde.material.opacity = 0.85 * (1 - p);
      f.matEtincelle.opacity = 1 - p;
      for (const e of f.etincelles) {
        e.m.position.set(e.vx * f.age, Math.max(0.5, e.vy * f.age - 0.5 * 0.35 * f.age * f.age * (f.taille / 40)), e.vz * f.age);
      }
    }
  }

  #majBarre(rec, b, camera) {
    const barre = rec.objet.userData.barre;
    barre.quaternion.copy(camera.quaternion);
    const part = Math.max(0, Math.min(1, b.pv / b.pvMax));
    barre.userData.plein.scale.x = barre.userData.largeur * part;
  }

  // Une entité qui disparaît en explosant : impact d'obus, obus de zone, tir ennemi, ennemi tué
  #exploser(e) {
    const feu = this.#style === 'nexus' || this.#style === 'multivers' ? [120, 235, 255] : [255, 170, 60];
    if (e instanceof Obus) this.#explosion(e.cibleX, e.cibleY, ZoneDegats.RAYON * 0.85, [255, 210, 130], true);
    else if (e instanceof Ennemi && e.pv <= 0) this.#explosion(e.x, e.y, Math.max(12, e.rayon * 1.5), e.rayon >= 30 ? [255, 120, 60] : feu, e.rayon >= 30);
    else if (e instanceof Projectile && e.rayonZone > 0) this.#explosion(e.x, e.y, Math.max(14, e.rayonZone * 0.6), e.couleur ?? feu);
    else if (e.constructor.name === 'TirEnnemi') this.#explosion(e.x, e.y, 14, [255, 160, 70]);
  }

  #synchroniser(jeu) {
    const vus = new Set();
    this.textes.length = 0;
    for (const e of jeu.entites) {
      if (e.estMort) continue;
      let rec = this.#entites.get(e);
      if (rec === undefined) {
        rec = this.#creer(e) ?? null;
        this.#entites.set(e, rec);
        if (rec && !rec.texte) this.#scene.add(rec.objet);
      }
      if (rec === null) continue;
      vus.add(e);
      if (rec.texte) {
        this.textes.push({ x: e.x, y: e.y, z: 24 + (1 - e.vie) * 20, texte: e.texte, couleur: e.couleur, vie: e.vie });
        continue;
      }
      rec.maj(rec, e, this.#camera);
    }
    for (const [e, rec] of this.#entites) {
      if (vus.has(e)) continue;
      if (rec && !rec.texte) {
        this.#scene.remove(rec.objet);
        rec.objet.userData.nettoyer?.();
        if (rec.objet.userData.statique) rec.objet.geometry.dispose();
        this.#exploser(e);
      }
      this.#entites.delete(e);
    }
  }

  // ---------- Aides de construction (anneaux, emplacements, portées, tourelle fantôme) ----------
  #reserve(liste, fabrique, n) {
    while (liste.length < n) {
      const o = fabrique();
      liste.push(o);
      this.#scene.add(o);
    }
    liste.forEach((o, i) => (o.visible = i < n));
  }

  #dessinerAides(aides) {
    const gAnneau = geo('anneau', () => new T.RingGeometry(0.992, 1, 96).rotateX(-Math.PI / 2));
    const gDisque = geo('disque', () => new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2));
    this.#reserve(this.#pool.anneaux, () => new T.Mesh(gAnneau, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })), aides.anneaux.length);
    aides.anneaux.forEach((a, i) => {
      const o = this.#pool.anneaux[i];
      o.position.set(a.x ?? 0, 1, a.y ?? 0);
      o.scale.set(a.r, 1, a.r);
      o.material.color.copy(couleur(a.couleur));
      o.material.opacity = a.pointille ? 0.4 : 0.14;
    });
    this.#reserve(this.#pool.portees, () => new T.Mesh(gAnneau, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide })), aides.portees.length);
    aides.portees.forEach((p, i) => {
      const o = this.#pool.portees[i];
      o.position.set(p.x, 1.5, p.y);
      o.scale.set(p.r, 1, p.r);
    });
    this.#reserve(this.#pool.disques, () => new T.Mesh(gDisque, new T.MeshBasicMaterial({ transparent: true, depthWrite: false })), aides.emplacements.length);
    aides.emplacements.forEach((p, i) => {
      const o = this.#pool.disques[i];
      o.position.set(p.x, 1.2, p.y);
      o.scale.set(p.survole ? 20 : 12, 1, p.survole ? 20 : 12);
      o.material.color.copy(couleur(p.couleur));
      o.material.opacity = p.survole ? 0.7 : p.actif ? 0.4 : 0.16;
    });
    // Tourelle fantôme
    if (aides.fantome) {
      if (this.#fantomeModele !== aides.fantome.modele) {
        if (this.#fantome) this.#scene.remove(this.#fantome);
        this.#fantomeModele = aides.fantome.modele;
        this.#fantome = modeleTourelle(aides.fantome.modele);
        this.#fantome.traverse((o) => {
          if (o.isMesh) {
            o.material = o.material.clone();
            o.material.transparent = true;
            o.material.opacity = 0.5;
            o.material.depthWrite = false;
            o.castShadow = false;
          }
        });
        this.#scene.add(this.#fantome);
      }
      this.#fantome.visible = true;
      this.#fantome.position.set(aides.fantome.x, 0, aides.fantome.y);
      this.#fantome.rotation.y = -aides.fantome.angle;
    } else if (this.#fantome) {
      this.#fantome.visible = false;
    }
  }

  // ---------- Caméra, projection, visée ----------
  #placerCamera(jeu) {
    const vitesse = 0.025;
    if (jeu.etat !== 'PAUSE') {
      if (this.#touches.has('ArrowLeft')) this.azimut -= vitesse;
      if (this.#touches.has('ArrowRight')) this.azimut += vitesse;
      if (this.#touches.has('ArrowUp')) this.inclinaison = Math.min(INCLINAISON_MAX, this.inclinaison + vitesse * 0.6);
      if (this.#touches.has('ArrowDown')) this.inclinaison = Math.max(INCLINAISON_MIN, this.inclinaison - vitesse * 0.6);
    }
    const distance = DISTANCE_BASE / jeu.zoom;
    const c = Math.cos(this.inclinaison);
    this.#camera.position.set(Math.sin(this.azimut) * c * distance, Math.sin(this.inclinaison) * distance, Math.cos(this.azimut) * c * distance);
    const secousse = Effets.decalage; // secousse d'écran : la caméra tremble autour de sa position
    this.#camera.position.x += secousse.x * 3;
    this.#camera.position.y += secousse.y * 3;
    this.#camera.lookAt(0, 0, 0);
    if (this.#scene.fog) {
      this.#scene.fog.near = distance * 1.1;
      this.#scene.fog.far = distance * 3.4;
    }
    this.#camera.updateMatrixWorld();
    this.#versionCamera++;
  }

  // Position (x, y) du plan de jeu sous la souris : remplace (mouseX - width / 2) / echelle de Jeu en mode 3D
  get sourisMonde() {
    if (!this.#camera) return this.#pointeur;
    const cle = `${mouseX},${mouseY},${this.#versionCamera},${width},${height}`;
    if (cle === this.#pointeur.cle) return this.#pointeur;
    this.#rayon.setFromCamera({ x: (mouseX / width) * 2 - 1, y: -(mouseY / height) * 2 + 1 }, this.#camera);
    if (this.#rayon.ray.intersectPlane(this.#plan, this.#vec)) {
      this.#pointeur.x = this.#vec.x;
      this.#pointeur.y = this.#vec.z;
    }
    this.#pointeur.cle = cle;
    return this.#pointeur;
  }

  // Point du monde (x, y, hauteur) -> pixels du canvas 2D (pour les textes)
  projeter(x, y, z = 0) {
    this.#vec.set(x, z, y).project(this.#camera);
    return { x: (this.#vec.x * 0.5 + 0.5) * width, y: (-this.#vec.y * 0.5 + 0.5) * height, devant: this.#vec.z < 1 };
  }

  // ---------- Image ----------
  // Dessine la scène et renvoie le canvas à recopier (null si la 3D n'est pas prête)
  rendre(jeu, aides) {
    if (!this.actif || !this.#renderer) return null;
    const hautes = Qualite.niveau.effets;
    const pr = Qualite.niveau.densitePixels === 0 ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const taille = `${width}x${height}x${pr}`;
    if (taille !== this.#taille) {
      this.#taille = taille;
      this.#renderer.setPixelRatio(pr);
      this.#renderer.setSize(width, height, false);
      this.#camera.aspect = width / height;
      this.#camera.updateProjectionMatrix();
    }
    if (this.#decorCourant !== jeu.decor) this.#appliquerMonde(jeu);
    this.#renderer.shadowMap.enabled = hautes;
    this.#soleil.castShadow = hautes;
    this.#placerCamera(jeu);
    this.#synchroniser(jeu);
    this.#dessinerAides(aides);
    this.#majEffets(jeu.etat !== 'PAUSE');
    this.#renderer.render(this.#scene, this.#camera);
    return this.#renderer.domElement;
  }
}

export default new GestionRendu3D();
