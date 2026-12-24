import Jeu from './src/Jeu.js';
import Son from './src/Son.js';
import Qualite from './src/Qualite.js';
import Menu from './src/Menu.js';
import Rendu3D from './src/Rendu3D.js';
import Progression, { DERNIER_MONDE_HISTOIRE, MONDE_INFINI, MONDE_ROGUELIKE } from './src/Progression.js';

// Police pixel Google Fonts, chargée avant le premier affichage (3 s max ; sans connexion : police par défaut)
const lienPolice = document.createElement('link');
lienPolice.rel = 'stylesheet';
lienPolice.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap';
document.head.append(lienPolice);
await Promise.race([
  new Promise((resolve) => {
    lienPolice.onload = resolve;
    lienPolice.onerror = resolve;
  }),
  new Promise((resolve) => setTimeout(resolve, 3000)),
]);
await document.fonts.load('16px "Press Start 2P"').catch(() => {});

// Le canvas occupe toute la fenêtre et suit son redimensionnement
await Canvas(window.innerWidth, window.innerHeight);

textFont('"Press Start 2P", monospace'); // guillemets internes : le nom contient des espaces et un chiffre

// Résolution du canvas selon la qualité (la plus grosse économie sur écrans Retina / 4K)
function appliquerQualite() {
  try {
    if (typeof pixelDensity === 'function') pixelDensity(Qualite.densitePixels);
    textFont('"Press Start 2P", monospace'); // le changement de résolution peut réinitialiser la police
  } catch {}
}
Qualite.surChangement = appliquerQualite;
appliquerQualite();

// Écran actif : le menu principal (jeu === null) ou une partie en cours
let jeu = null;
let menu = null;

function afficherMenu() {
  jeu = null;
  menu = new Menu(lancerMode);
}

// Crée une partie et branche les actions du menu pause (recommencer / menu principal)
function nouveauJeu(monde, intro = true) {
  const partie = new Jeu(monde, intro);
  partie.surRecommencer = () => (jeu = nouveauJeu(monde, false));
  partie.surQuitter = afficherMenu;
  return partie;
}

function lancerMode(mode) {
  if (mode === 'histoire') jeu = nouveauJeu(Progression.mondeReprise);
  else if (mode === 'infini') jeu = nouveauJeu(MONDE_INFINI);
  else if (mode === 'roguelike') jeu = nouveauJeu(MONDE_ROGUELIKE);
}

// Pause automatique si on change d'onglet ou de fenêtre pendant une partie
function pauseAutomatique() {
  if (jeu !== null && (jeu.etat === 'NAVIGATION' || jeu.etat === 'CONSTRUCTION')) jeu.mettreEnPause();
}
window.addEventListener('blur', pauseAutomatique);
document.addEventListener('visibilitychange', () => document.hidden && pauseAutomatique());

afficherMenu();
Rendu3D.restaurer(); // réactive la 3D si le joueur l'avait choisie (sans effet hors ligne)
let dernierImage = performance.now();

// Molette : dézoom (vers le bas) / zoom (vers le haut)
window.addEventListener('wheel', (e) => jeu?.zoomer(e.deltaY > 0 ? 1 / 1.1 : 1.1), { passive: true });

window.addEventListener('contextmenu', (e) => e.preventDefault()); // pas de menu du navigateur : le clic droit sert à vendre
window.addEventListener('resize', () => resizeCanvas(window.innerWidth, window.innerHeight));

q5.draw = function () {
  const maintenant = performance.now();
  Qualite.mesurer(maintenant - dernierImage, (jeu ? jeu.vitesse === 1 : true) && document.visibilityState === 'visible'); // mode AUTO
  dernierImage = maintenant;
  if (jeu === null) {
    menu.afficher();
    return;
  }
  jeu.mettreAJour();
  jeu.afficher();
};

q5.mousePressed = function () {
  if (jeu === null) {
    if (String(mouseButton).toLowerCase() !== 'right') menu.cliquer();
    return;
  }
  if (String(mouseButton).toLowerCase() === 'right') jeu.cliquerDroit(); // clic droit : vendre une tourelle
  else jeu.cliquer();
};

// Clavier AZERTY : la rangée du haut donne & é " ' sans Maj. On lit la touche PHYSIQUE pour retrouver le chiffre.
function lireTouche(e) {
  const chiffre = /^(?:Digit|Numpad)([0-9])$/.exec(e?.code ?? '');
  return chiffre && key.length === 1 ? chiffre[1] : key; // pavé numérique sans Verr. num. : on garde la flèche
}

q5.keyPressed = function (e) {
  if (e?.ctrlKey || e?.metaKey || e?.altKey) return; // raccourcis du navigateur (Ctrl+1, Cmd+R...)
  const touche = lireTouche(e);
  if (key === 'Tab') e?.preventDefault(); // Tab sert au rendu 2D/3D, pas à changer le focus
  if (key.toLowerCase() === 'g') {
    Qualite.cycler(); // G : qualité graphique (AUTO / ÉLEVÉ / MOYEN / BAS), même en pause
    return;
  }
  if (key.toLowerCase() === 'm') {
    Son.basculerMuet(); // M : son activé / coupé, quel que soit l'état du jeu
    return;
  }
  if (jeu === null) {
    menu.appuyerTouche(touche);
    return;
  }
  if (key === 'Escape') {
    // En jeu : Échap met en pause ; en pause il reprend ; depuis l'intro ou une fin de partie, il ramène au menu
    if (jeu.etat === 'NAVIGATION' || jeu.etat === 'CONSTRUCTION' || jeu.etat === 'PACTE') jeu.mettreEnPause();
    else if (jeu.etat === 'PAUSE') jeu.reprendre();
    else afficherMenu();
    return;
  }
  if (key.toLowerCase() === 'l' && jeu.ui.afficherDebug) {
    jeu = nouveauJeu(jeu.estDernierMonde ? 1 : jeu.monde + 1); // L : saute au monde suivant (test / admin)
    return;
  }
  if (jeu.etat === 'GAME_OVER' && (key.toLowerCase() === 'r' || key === 'Enter')) {
    jeu = nouveauJeu(jeu.monde, false); // on rejoue le monde en cours (sans réafficher l'introduction)
    return;
  }
  if (jeu.etat === 'VICTOIRE') {
    if (key === 'Enter') {
      // monde suivant de l'Histoire ; après le dernier, retour au menu (les autres modes sont débloqués)
      if (jeu.monde < DERNIER_MONDE_HISTOIRE) jeu = nouveauJeu(jeu.monde + 1);
      else afficherMenu();
    }
    else if (key.toLowerCase() === 'r') jeu = nouveauJeu(jeu.monde, false);
    else jeu.appuyerTouche(touche); // testament du Roguelike
    return;
  }
  jeu.appuyerTouche(touche);
};
