import TourelleCanon from './TourelleCanon.js';
import TourelleSniper from './TourelleSniper.js';
import TourelleRafale from './TourelleRafale.js';
import TourelleFoudre from './TourelleFoudre.js';
import TourelleNova from './TourelleNova.js';
import TourelleBraise from './TourelleBraise.js';
import TourelleMortier from './TourelleMortier.js';
import TourelleCryo from './TourelleCryo.js';
import Ennemi1 from './Ennemi1.js';
import Ennemi2 from './Ennemi2.js';
import Ennemi3 from './Ennemi3.js';
import Ennemi4 from './Ennemi4.js';
import Boss from './Boss.js';
import Titan from './Titan.js';
import { Rampant, Colosse, Golem, CoeurVolcan } from './EnnemisMonde2.js';
import { Glitch, Bloc, Artilleur, Essaim, Gardien, Architecte } from './EnnemisMonde3.js';
import { Regenerant, Fantome } from './EnnemisMonde4.js';

// Mode Infini : ennemis possibles [classe, vague d'apparition, poids] et modificateurs de vague
const POOL_INFINI = [
  [Ennemi1, 1, 6], [Rampant, 1, 4], [Glitch, 2, 4], [Ennemi2, 3, 3], [Ennemi3, 5, 2], [Colosse, 6, 2], [Bloc, 6, 2],
  [Essaim, 8, 2], [Artilleur, 9, 2], [Regenerant, 10, 2], [Ennemi4, 12, 2], [Fantome, 14, 2],
];
const MUTATEURS = [
  { nom: 'HORDE', desc: '+60 % d\'ennemis, plus serrés', nombre: 1.6, vie: 0.8, delai: 0.7 },
  { nom: 'BLINDÉS', desc: 'Armure +4, gains +30 %', armure: 4, argent: 1.3 },
  { nom: 'TURBO', desc: 'Ennemis +40 % plus rapides, gains +20 %', vitesse: 1.4, argent: 1.2 },
  { nom: 'COLOSSES', desc: 'Moitié moins d\'ennemis, vie x2, gains +50 %', nombre: 0.5, vie: 2, argent: 1.5 },
  { nom: 'BONANZA', desc: 'Gains x2 !', argent: 2 },
];
const BOSS_INFINI = [Boss, Golem, Gardien]; // un boss toutes les 5 vagues, dans cet ordre
const MEGA_BOSS_INFINI = [Titan, CoeurVolcan, Architecte]; // un méga-boss toutes les 25 vagues

function tirerDansPool(n, t) {
  const dispo = POOL_INFINI.filter(([, depuis]) => n >= depuis);
  let reste = t * dispo.reduce((somme, [, , poids]) => somme + poids, 0);
  for (const [classe, , poids] of dispo) {
    reste -= poids;
    if (reste < 0) return classe;
  }
  return dispo[0][0];
}

// Roguelike « Les Serments » : ennemis possibles [classe, vague d'apparition]
const POOL_SERMENTS = [
  [Ennemi1, 1], [Rampant, 1], [Ennemi2, 3], [Ennemi3, 4], [Glitch, 5], [Colosse, 8], [Essaim, 9],
  [Ennemi4, 11], [Regenerant, 13], [Fantome, 15],
];
const BOSS_FINAUX = [Titan, CoeurVolcan, Architecte];

// Tout ce qui change d'un monde à l'autre : tourelles, ennemis, courbe des vagues, décor, règle spéciale.
// `ennemi(n, tirage)` renvoie la CLASSE d'ennemi ; `boss(n)` renvoie { classe, nombre } ou null.
export const MONDES = {
  1: {
    nom: 'MONDE 1 : LA PLAINE',
    nomCourt: 'Monde 1',
    intro: {
      titre: 'MONDE 1 : LA PLAINE',
      entrees: [
        ['Objectif', 'Survis à 50 vagues. Un boss arrive toutes les 5 vagues et le Titan ferme la marche.'],
        ['Tourelles', 'Canon, Sniper, Rafale, Foudre et Nova. Chaque type a sa zone de pose (un anneau) et certaines zones sont à acheter.'],
        ['Overcharge', 'Quand tous les emplacements d\'un type sont occupés, tu peux le surcharger quelques secondes.'],
        ['Élite', 'Une seule tourelle élite est possible par type.'],
        ['Ennemis', 'Lourds, éclaireurs rapides et, dès la vague 12, des blindés qui réduisent chaque coup.'],
        ['Base', 'Elle s\'améliore en mode construction (touche B) mais ne se soigne jamais.'],
      ],
    },
    fond: [88, 138, 72], // vert prairie
    decor: 'plaine',
    argentDepart: 100,
    victoire: 'Le Titan est tombé : la Plaine est libérée !',
    tourelles: () => [new TourelleCanon(0, 0), new TourelleSniper(0, 0), new TourelleRafale(0, 0), new TourelleFoudre(0, 0), new TourelleNova(0, 0)],
    aide: [],
    vagues: {
      derniere: 50,
      facteurVie: (n) => (1 + 0.12 * (n - 1) + 0.0055 * (n - 1) ** 2) * 1.02 ** Math.max(0, n - 10),
      delai: (n) => Math.max(12, Math.round(50 - 1.8 * n)),
      nombre: (n) => Math.round(6 + 2 * n),
      ennemi: (n, t) => {
        const p3 = n < 6 ? 0 : Math.min(0.3, 0.04 * (n - 5)); // éclaireurs
        const p4 = n < 12 ? 0 : Math.min(0.3, 0.03 * (n - 11)); // blindés
        const p2 = Math.min(0.5, 0.05 * (n - 1)); // lourds
        if (t < p3) return Ennemi3;
        if (t < p3 + p4) return Ennemi4;
        return t < p3 + p4 + p2 ? Ennemi2 : Ennemi1;
      },
      boss: (n) => (n === 50 ? { classe: Titan, nombre: 1 } : n % 5 === 0 ? { classe: Boss, nombre: n >= 30 ? 2 : 1 } : null),
    },
  },
  2: {
    nom: 'MONDE 2 : LE VOLCAN',
    nomCourt: 'Monde 2',
    intro: {
      titre: 'MONDE 2 : LE VOLCAN',
      entrees: [
        ['Objectif', 'Survis à 30 vagues. Un Golem arrive toutes les 5 vagues et le Cœur du Volcan est le boss final.'],
        ['Tourelles', 'Braise, Mortier et Cryo seulement.'],
        ['Placement libre', 'N\'importe quelle tourelle, n\'importe où : 24 emplacements partagés pour jusqu\'à 34 tourelles, il faut choisir.'],
        ['Surchauffe', 'Une tourelle chaude tire plus fort mais chauffe plus vite. À 100 %, elle surchauffe et arrête de tirer.'],
        ['Ennemis', 'Des rampants et des colosses armurés, de plus en plus nombreux.'],
      ],
    },
    fond: [66, 46, 44],
    decor: 'volcan',
    argentDepart: 120,
    victoire: 'Le Cœur du Volcan s\'éteint : le Volcan est sauvé.',
    tourelles: () => [new TourelleBraise(0, 0), new TourelleMortier(0, 0), new TourelleCryo(0, 0)],
    // Règle spéciale : emplacements LIBRES (n'importe quelle tourelle n'importe où) + SURCHAUFFE
    placementLibre: true,
    anneaux: [[90, 6], [150, 8], [215, 10]], // [rayon, nombre d'emplacements] : 24 places pour 34 tourelles possibles
    aide: [['Places', 'Libres : tout type, partout'], ['Chaleur', 'Chaud = plus fort, chauffe +vite'], ['100 %', 'Surchauffe : tir coupé']],
    vagues: {
      derniere: 30,
      facteurVie: (n) => (1 + 0.15 * (n - 1) + 0.007 * (n - 1) ** 2) * 1.035 ** Math.max(0, n - 8),
      delai: (n) => Math.max(14, Math.round(46 - 1.2 * n)),
      nombre: (n) => Math.round(5 + 1.7 * n),
      ennemi: (n, t) => (t < Math.min(0.4, 0.025 * n) ? Colosse : Rampant),
      boss: (n) => (n === 30 ? { classe: CoeurVolcan, nombre: 1 } : n % 5 === 0 ? { classe: Golem, nombre: n >= 20 ? 2 : 1 } : null),
    },
  },
  3: {
    nom: 'MONDE 3 : LE NEXUS',
    nomCourt: 'Monde 3',
    toucheNexus: 'q',
    intro: {
      titre: 'MONDE 3 : LE NEXUS',
      entrees: [
        ['Objectif', 'Survis à 30 vagues. Un Gardien arrive toutes les 5 vagues et l\'Architecte est le boss final.'],
        ['Aucune tourelle', 'La base, le Nexus, est la seule défense. Tout l\'argent va dans son arbre de 20 améliorations.'],
        ['Arbre', '4 onglets (touches 1 à 4) : Offense, Techno, Défense, Économie. Clique pour acheter. Certaines améliorations demandent un niveau dans une autre.'],
        ['Surcharge', 'Une fois achetée (Techno), la touche Q double la cadence quelques secondes.'],
        ['Artilleurs', 'Ils tirent de loin sur la base : il faut de la portée, des drones, des soldats ou la frappe orbitale.'],
        ['Soin', 'Contrairement aux autres mondes, le Nexus peut se soigner (Nanites) et se blinder.'],
      ],
    },
    fond: [16, 18, 40],
    decor: 'nexus',
    argentDepart: 200,
    victoire: 'L\'Architecte s\'effondre : le Nexus est enfin à l\'abri du Vide.',
    // Règle spéciale : AUCUNE tourelle. La base (le Nexus) est la seule défense et s'achète un arbre de 20 améliorations
    nexus: true,
    tourelles: () => [],
    aideTouches: [
      ['1-4', 'Onglets du Nexus'],
      ['Clic', 'Acheter une amélioration'],
      ['U', 'Acheter la moins chère'],
      ['C', 'Onglet suivant'],
      ['Q', 'Surcharge du Nexus'],
      ['Espace', 'Lancer la vague'],
      ['V', 'Changer la vitesse'],
      ['Tab', 'Rendu 2D / 3D'],
      ['P', 'Pause'],
      ['+ - 0', 'Zoom'],
      ['M', 'Son activé / coupé'],
      ['G', 'Qualité graphique'],
      ['H', 'Masquer / afficher l\'aide'],
      ['D', 'Panneau debug / admin'],
    ],
    aide: [['Artilleur', 'Tire de loin : portée !']],
    vagues: {
      derniere: 30,
      facteurVie: (n) => (1 + 0.12 * (n - 1) + 0.005 * (n - 1) ** 2) * 1.025 ** Math.max(0, n - 8),
      delai: (n) => Math.max(12, Math.round(44 - 1.2 * n)),
      nombre: (n) => Math.round(5 + 1.6 * n),
      ennemi: (n, t) => {
        const pBloc = n < 3 ? 0 : Math.min(0.3, 0.03 * (n - 2));
        const pArtilleur = n < 6 ? 0 : Math.min(0.2, 0.02 * (n - 5));
        const pEssaim = n < 4 ? 0 : Math.min(0.2, 0.02 * (n - 3));
        if (t < pArtilleur) return Artilleur;
        if (t < pArtilleur + pEssaim) return Essaim;
        return t < pArtilleur + pEssaim + pBloc ? Bloc : Glitch;
      },
      boss: (n) => (n === 30 ? { classe: Architecte, nombre: 1 } : n % 5 === 0 ? { classe: Gardien, nombre: n >= 20 ? 2 : 1 } : null),
    },
  },
  4: {
    nom: 'MODE INFINI : LE MULTIVERS',
    nomCourt: 'Mode Infini',
    fond: [38, 30, 56],
    decor: 'multivers',
    argentDepart: 300,
    victoire: '', // jamais atteinte : pas de vague finale
    nexus: true, // la base est le Nexus (arbre d'améliorations)...
    toucheNexus: 's',
    // ... ET toutes les tourelles des Mondes 1 et 2, en placement libre (touches 1 à 8)
    tourelles: () => [
      new TourelleCanon(0, 0), new TourelleSniper(0, 0), new TourelleRafale(0, 0), new TourelleFoudre(0, 0), new TourelleNova(0, 0),
      new TourelleBraise(0, 0), new TourelleMortier(0, 0), new TourelleCryo(0, 0),
    ],
    placementLibre: true,
    vente: true, // clic droit ou Suppr sur une tourelle (mode construction) : revente à 70 % de l'argent investi
    // Réglages propres au Mode Infini : chaque tourelle a un rôle (les valeurs écrasent celles de la classe)
    reglages: {
      Canon: { marque: true }, // marque les cibles : +20 % de dégâts subis de TOUTES les tourelles
      Rafale: { gelDeBase: true, capacite: 'Gel profond : ralentit de 70 %' }, // ralentit dès le niveau 1
      Cryo: { gelZone: 0.75, capacite: 'Givre profond : ralentit de 50 %' }, // ralentit de 25 % toute sa zone dès le niveau 1
      Nova: { exigeTout: false, prixZone: 1500 }, // plus besoin d'avoir rempli tous les autres types
    },
    anneaux: [[90, 6], [150, 8], [215, 10], [285, 12], [360, 14]], // 50 places pour 76 tourelles possibles
    intro: {
      titre: 'MODE INFINI : LE MULTIVERS',
      entrees: [
        ['Objectif', 'Aucune vague finale : survis le plus longtemps possible. Ton record est sauvegardé.'],
        ['Tout est mélangé', '8 tourelles (Mondes 1 et 2), placement libre sur 50 emplacements, zones à acheter, Overcharge, élites et surchauffe.'],
        ['Le Nexus', 'La base a son arbre de 20 améliorations (panneau à gauche). Touche S : surcharge, C : onglet suivant, U en navigation : achat du moins cher.'],
        ['Ennemis', 'Tous ceux des 3 mondes, plus le Régénérant (se soigne) et le Fantôme (intouchable par phases).'],
        ['Rôles', 'Canon : marque les cibles (+20 % de dégâts subis). Rafale et Cryo ralentissent. Sniper et Mortier : armure et longue portée. Foudre et Nova : hordes. Braise : brûlure. Cryo refroidit aussi.'],
        ['Vente', 'Mode construction : clic droit (ou Suppr) sur une tourelle pour la vendre et récupérer 70 % de l\'argent investi.'],
        ['Mutateurs', 'Dès la vague 4, une vague sur deux environ est modifiée : Horde, Blindés, Turbo, Colosses ou Bonanza.'],
        ['Boss', 'Un boss toutes les 5 vagues, un méga-boss toutes les 25. Leur nombre et leur force montent sans fin.'],
      ],
    },
    aide: [['Clic droit', 'Vendre (ou Suppr)'], ['S', 'Surcharge du Nexus'], ['C', 'Onglet du Nexus'], ['U (nav.)', 'Acheter Nexus']],
    vagues: {
      derniere: Infinity,
      facteurVie: (n) => (1 + 0.12 * (n - 1) + 0.006 * (n - 1) ** 2) * 1.03 ** Math.max(0, n - 10),
      delai: (n) => Math.max(10, Math.round(46 - 1.2 * n)),
      nombre: (n) => Math.min(100, Math.round(6 + 1.8 * n)),
      ennemi: (n, t) => tirerDansPool(n, t),
      boss: (n) => {
        if (n % 25 === 0) return { classe: MEGA_BOSS_INFINI[(n / 25 - 1) % 3], nombre: 1 + Math.floor(n / 75) };
        if (n % 5 === 0) return { classe: BOSS_INFINI[(n / 5 - 1) % 3], nombre: 1 + Math.floor(n / 30) };
        return null;
      },
      // Mutateur : pas pendant les 3 premières vagues ni les vagues de boss, sinon 60 % de chances
      modificateur: (n) => (n < 4 || n % 5 === 0 || Math.random() < 0.4 ? null : MUTATEURS[Math.floor(Math.random() * MUTATEURS.length)]),
    },
  },
  5: {
    nom: 'ROGUELIKE : LES SERMENTS',
    nomCourt: 'Roguelike',
    intro: {
      titre: 'LES SERMENTS',
      entrees: [
        ['Objectif', 'Survis à 20 vagues. La base tombe, la partie est finie.'],
        ['Départ', 'Deux tourelles tirées au hasard. Les autres ne s\'obtiennent que par serment.'],
        ['Serments', 'Après chaque vague : un don immédiat, contre un prix qui dure toute la partie. Tu peux refuser.'],
        ['Némésis', 'L\'ennemi qui détruit ta base reçoit un nom et t\'attend à la vague 7 de la partie suivante. Abats-le pour un don sans prix.'],
        ['Testament', 'En fin de partie, lègue un de tes dons à la suivante.'],
      ],
    },
    fond: [52, 44, 62],
    decor: 'multivers',
    argentDepart: 140,
    victoire: '',
    roguelike: true,
    placementLibre: true,
    vente: true,
    anneaux: [[90, 6], [150, 8], [215, 10]],
    tourelles: () => [], // remplies par Roguelike.commencer()
    aide: [['1 2 3 / 0', 'Signer / refuser'], ['Clic droit', 'Vendre (ou Suppr)']],
    vagues: {
      derniere: 20,
      facteurVie: (n) => (1 + 0.19 * (n - 1) + 0.028 * (n - 1) ** 2) * 1.077 ** Math.max(0, n - 8),
      delai: (n) => Math.max(14, Math.round(48 - 1.6 * n)),
      nombre: (n) => Math.round(6 + 1.8 * n),
      ennemi: (n, t) => {
        const dispo = POOL_SERMENTS.filter(([, depuis]) => n >= depuis);
        return dispo[Math.floor(t * dispo.length)][0];
      },
      boss: (n) => {
        if (n === 20) return { classe: BOSS_FINAUX[Math.floor(Math.random() * 3)], nombre: 1 };
        return n % 5 === 0 ? { classe: n === 5 ? Boss : n === 10 ? Golem : Gardien, nombre: 1 } : null;
      },
    },
  },
};

