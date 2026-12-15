// Monde 3 : il n'y a AUCUNE tourelle. Tout se joue sur la base (le « Nexus »), qui s'achète un arbre d'améliorations.
// Ce fichier est la source unique des chiffres : Nexus.js applique les EFFETS, Interface.js affiche les descriptions.
//   - 4 branches (onglets du panneau), 20 améliorations, chacune avec plusieurs niveaux
//   - `requiert: [id, niveau]` : l'amélioration reste verrouillée tant que l'autre n'a pas ce niveau
//   - `prix(n)` : coût du niveau suivant quand on est au niveau n (avant remise du Négociateur)
// Impossible de tout acheter en une partie : il faut choisir une stratégie !

export const BRANCHES = [
  { nom: 'OFFENSE', couleur: [235, 95, 85] },
  { nom: 'TECHNO', couleur: [175, 125, 245] },
  { nom: 'DÉFENSE', couleur: [80, 205, 170] },
  { nom: 'ÉCONOMIE', couleur: [240, 200, 80] },
];

// Valeurs en fonction du niveau n de l'amélioration (n = 0 : pas achetée)
export const EFFETS = {
  degats: (n) => 14 * (1 + 0.3 * n),
  cadence: (n) => 26 * 0.93 ** n, // frames entre deux salves
  portee: (n) => 170 * (1 + 0.12 * n),
  crit: (n) => 0.06 * n, // chance de coup critique (x3)
  nbTirs: (n) => 1 + n, // cibles distinctes par salve
  perce: (n) => 0.2 * n, // part des dégâts qui ignore l'armure
  drones: (n) => n,
  rebonds: (n) => n, // arc électrique : rebonds à 50 % des dégâts
  delaiGel: (n) => Math.max(150, 450 - 50 * n), // frames entre deux impulsions
  rayonGel: (n) => 110 + 30 * n,
  delaiFrappe: (n) => Math.round(720 * 0.8 ** (n - 1)), // frames entre deux frappes orbitales
  maxSoldats: (n) => 1 + n,
  delaiSoldat: (n) => Math.round(480 * 0.85 ** (n - 1)),
  dureeSurcharge: (n) => 300 + 60 * (n - 1), // frames
  rechargeSurcharge: (n) => 2400 - 180 * (n - 1), // frames
  pvMax: (n) => 100 + 25 * n,
  bouclier: (n) => 20 * n,
  regen: (n) => 0.005 * n, // PV par frame (0,3 PV/s par niveau)
  epines: (n) => 3 * n, // dégâts par tick de 15 frames (+ 1 % des PV de l'ennemi)
  gains: (n) => 1 + 0.08 * n,
  prime: (n) => 12 * n,
  interets: (n) => 0.02 * n,
  remise: (n) => 1 - 0.04 * n,
};

const f = (x) => String(Math.round(x * 10) / 10);
const s = (n) => (n > 1 ? 's' : '');
const prix = (base, croissance) => (n) => Math.round(base * croissance ** n);

// `desc(k)` décrit l'effet AU NIVEAU k (le niveau suivant, ou le niveau actuel si l'amélioration est au max)
export const AMELIORATIONS = [
  // ---------- OFFENSE ----------
  { id: 'puissance', branche: 0, nom: 'Puissance', max: 12, prix: prix(25, 1.4), requiert: null, desc: (k) => 'Dégâts : ' + f(EFFETS.degats(k)) },
  { id: 'cadence', branche: 0, nom: 'Cadence', max: 10, prix: prix(35, 1.42), requiert: null, desc: (k) => 'Cadence : ' + f(60 / EFFETS.cadence(k)) + ' tirs/s' },
  { id: 'portee', branche: 0, nom: 'Portée', max: 8, prix: prix(30, 1.45), requiert: null, desc: (k) => 'Portée : ' + Math.round(EFFETS.portee(k)) + ' px' },
  { id: 'critique', branche: 0, nom: 'Critique', max: 8, prix: prix(90, 1.5), requiert: ['puissance', 2], desc: (k) => 'Critiques x3 : ' + Math.round(EFFETS.crit(k) * 100) + ' %' },
  { id: 'multitir', branche: 0, nom: 'Multi-tir', max: 5, prix: prix(150, 1.9), requiert: ['cadence', 3], desc: (k) => 'Salve : ' + EFFETS.nbTirs(k) + ' cibles' },
  { id: 'perforant', branche: 0, nom: 'Perforant', max: 5, prix: prix(120, 1.6), requiert: ['puissance', 3], desc: (k) => 'Ignore ' + Math.round(EFFETS.perce(k) * 100) + ' % d\'armure' },

  // ---------- TECHNO ----------
  { id: 'drones', branche: 1, nom: 'Drones', max: 6, prix: prix(110, 1.6), requiert: null, desc: (k) => k + ' drone' + s(k) + ' orbital' + (k > 1 ? 'aux' : '') },
  { id: 'arc', branche: 1, nom: 'Arc électrique', max: 4, prix: prix(160, 1.7), requiert: ['puissance', 4], desc: (k) => 'Arc : ' + k + ' rebond' + s(k) + ' à 50 %' },
  { id: 'gel', branche: 1, nom: 'Impulsion gel', max: 5, prix: prix(90, 1.55), requiert: null, desc: (k) => 'Gel : ' + EFFETS.rayonGel(k) + ' px, ' + f(EFFETS.delaiGel(k) / 60) + ' s' },
  { id: 'frappe', branche: 1, nom: 'Frappe orbitale', max: 5, prix: prix(200, 1.7), requiert: ['drones', 2], desc: (k) => 'Frappe toutes les ' + f(EFFETS.delaiFrappe(k) / 60) + ' s' },
  { id: 'legion', branche: 1, nom: 'Légion', max: 5, prix: prix(130, 1.6), requiert: null, desc: (k) => EFFETS.maxSoldats(k) + ' soldats max, 1/' + f(EFFETS.delaiSoldat(k) / 60) + ' s' },
  { id: 'surcharge', branche: 1, nom: 'Surcharge', max: 5, prix: prix(250, 1.8), requiert: ['cadence', 2], desc: (k) => 'x2 cadence ' + f(EFFETS.dureeSurcharge(k) / 60) + ' s / ' + Math.round(EFFETS.rechargeSurcharge(k) / 60) + ' s' },

  // ---------- DÉFENSE ----------
  { id: 'blindage', branche: 2, nom: 'Blindage', max: 10, prix: prix(30, 1.36), requiert: null, desc: (k) => 'PV max : ' + EFFETS.pvMax(k) + ' (+25 PV)' },
  { id: 'bouclier', branche: 2, nom: 'Bouclier', max: 8, prix: prix(70, 1.5), requiert: null, desc: (k) => 'Bouclier : ' + EFFETS.bouclier(k) + ' PV' },
  { id: 'nanites', branche: 2, nom: 'Nanites', max: 5, prix: prix(100, 1.6), requiert: ['blindage', 2], desc: (k) => 'Soin : ' + f(EFFETS.regen(k) * 60) + ' PV/s' },
  { id: 'epines', branche: 2, nom: 'Épines', max: 5, prix: prix(80, 1.55), requiert: ['bouclier', 1], desc: (k) => 'Aura de contact : ' + EFFETS.epines(k) * 4 + '/s' },

  // ---------- ÉCONOMIE ----------
  { id: 'recycleur', branche: 3, nom: 'Recycleur', max: 8, prix: prix(60, 1.55), requiert: null, desc: (k) => 'Gains des morts +' + Math.round((EFFETS.gains(k) - 1) * 100) + ' %' },
  { id: 'prime', branche: 3, nom: 'Prime', max: 6, prix: prix(50, 1.6), requiert: null, desc: (k) => 'Bonus de vague +' + EFFETS.prime(k) + ' $' },
  { id: 'interets', branche: 3, nom: 'Intérêts', max: 4, prix: prix(120, 1.8), requiert: ['recycleur', 2], desc: (k) => 'Intérêts : ' + Math.round(EFFETS.interets(k) * 100) + ' % / vague' },
  { id: 'negociateur', branche: 3, nom: 'Négociateur', max: 5, prix: prix(100, 1.9), requiert: ['prime', 1], desc: (k) => 'Prix des achats -' + Math.round((1 - EFFETS.remise(k)) * 100) + ' %' },
];

export const PAR_BRANCHE = BRANCHES.map((_, b) => AMELIORATIONS.filter((a) => a.branche === b));
export const PAR_ID = Object.fromEntries(AMELIORATIONS.map((a) => [a.id, a]));
