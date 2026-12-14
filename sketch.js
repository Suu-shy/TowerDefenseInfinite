import Jeu from './src/Jeu.js';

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

let jeu = new Jeu();

// Molette : dézoom (vers le bas) / zoom (vers le haut)
window.addEventListener('wheel', (e) => jeu.zoomer(e.deltaY > 0 ? 1 / 1.1 : 1.1), { passive: true });

window.addEventListener('resize', () => resizeCanvas(window.innerWidth, window.innerHeight));

q5.draw = function () {
  jeu.mettreAJour();
  jeu.afficher();
};

q5.mousePressed = function () {
  jeu.cliquer();
};

q5.keyPressed = function () {
  if (jeu.etat === 'GAME_OVER' && key.toLowerCase() === 'r') {
    jeu = new Jeu(jeu.monde); // on rejoue le monde en cours
    return;
  }
  if (jeu.etat === 'VICTOIRE') {
    if (key === 'Enter') jeu = new Jeu(jeu.estDernierMonde ? 1 : jeu.monde + 1); // monde suivant (ou retour au Monde 1 après le dernier)
    else if (key.toLowerCase() === 'r') jeu = new Jeu(jeu.monde);
    return;
  }
  jeu.appuyerTouche(key);
};
