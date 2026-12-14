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

// Tout ce qui change d'un monde à l'autre : tourelles, ennemis, courbe des vagues, décor, règle spéciale.
// `ennemi(n, tirage)` renvoie la CLASSE d'ennemi ; `boss(n)` renvoie { classe, nombre } ou null.
export const MONDES = {
  1: {
    nom: 'MONDE 1 : LA PLAINE',
    fond: [78, 80, 82],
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
    fond: [66, 46, 44],
    argentDepart: 120,
    victoire: 'Le Cœur du Volcan s\'éteint : le dernier monde est sauvé.',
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
};

export const NB_MONDES = Object.keys(MONDES).length;
