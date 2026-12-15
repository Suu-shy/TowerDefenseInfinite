import Jeu from './src/Jeu.js';
import Son from './src/Son.js';
import Qualite from './src/Qualite.js';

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

let jeu = new Jeu();
let dernierImage = performance.now();

// Molette : dézoom (vers le bas) / zoom (vers le haut)
window.addEventListener('wheel', (e) => jeu.zoomer(e.deltaY > 0 ? 1 / 1.1 : 1.1), { passive: true });

window.addEventListener('resize', () => resizeCanvas(window.innerWidth, window.innerHeight));

q5.draw = function () {
  const maintenant = performance.now();
  Qualite.mesurer(maintenant - dernierImage, jeu.vitesse === 1 && document.visibilityState === 'visible'); // mode AUTO
  dernierImage = maintenant;
  jeu.mettreAJour();
  jeu.afficher();
};

q5.mousePressed = function () {
  jeu.cliquer();
};

q5.keyPressed = function () {
  if (key.toLowerCase() === 'g') {
    Qualite.cycler(); // G : qualité graphique (AUTO / ÉLEVÉ / MOYEN / BAS), même en pause
    return;
  }
  if (key.toLowerCase() === 'm') {
    Son.basculerMuet(); // M : son activé / coupé, quel que soit l'état du jeu
    return;
  }
  if (key.toLowerCase() === 'l') {
    jeu = new Jeu(jeu.estDernierMonde ? 1 : jeu.monde + 1); // L : saute au monde suivant (test / admin)
    return;
  }
  if (jeu.etat === 'GAME_OVER' && key.toLowerCase() === 'r') {
    jeu = new Jeu(jeu.monde, false); // on rejoue le monde en cours (sans réafficher l'introduction)
    return;
  }
  if (jeu.etat === 'VICTOIRE') {
    if (key === 'Enter') jeu = new Jeu(jeu.estDernierMonde ? 1 : jeu.monde + 1); // monde suivant (ou retour au Monde 1 après le dernier)
    else if (key.toLowerCase() === 'r') jeu = new Jeu(jeu.monde, false);
    return;
  }
  jeu.appuyerTouche(key);
};
