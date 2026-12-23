import Qualite from './Qualite.js';
// Sons du jeu : tout est synthétisé avec la Web Audio API (aucun fichier audio à charger).
// Usage : Son.jouer('canon'). Les sons sont limités par un délai minimal (en temps réel) pour que
// les vitesses x10 / x50 ou 30 tourelles qui tirent en même temps ne saturent pas les haut-parleurs.

const CLE_MUET = 'defendsLaBaseMuet';
const CLE_VOLUME = 'defendsLaBaseVolume';
const VOLUME_MASTER = 0.5;
const NIVEAUX_VOLUME = [1, 0.7, 0.4, 0.15]; // facteurs appliqués au volume maître (bouton VOLUME du menu pause)

function lireVolume() {
  try {
    const i = Number(localStorage.getItem(CLE_VOLUME));
    return Number.isInteger(i) && i >= 0 && i < NIVEAUX_VOLUME.length ? i : 0;
  } catch {
    return 0;
  }
}

function lireMuet() {
  try {
    return localStorage.getItem(CLE_MUET) === '1';
  } catch {
    return false; // stockage indisponible : son activé par défaut
  }
}

class MoteurSon {
  #ctx = null;
  #master = null;
  #bruit = null; // tampon de bruit blanc partagé
  #muet = lireMuet();
  #niveauVolume = lireVolume();
  #dernier = {}; // nom -> dernier instant de lecture (ms)
  #voix = 0; // sons en cours (plafonné)

  constructor() {
    // Les navigateurs exigent un geste de l'utilisateur avant de produire du son
    const debloquer = () => this.#debloquer();
    for (const evenement of ['pointerdown', 'keydown', 'touchstart']) {
      window.addEventListener(evenement, debloquer, { passive: true });
    }
  }

  get muet() {
    return this.#muet;
  }

  // Volume en pourcentage (100, 70, 40, 15)
  get volume() {
    return Math.round(NIVEAUX_VOLUME[this.#niveauVolume] * 100);
  }

  #appliquerVolume() {
    if (this.#master) this.#master.gain.value = this.#muet ? 0 : VOLUME_MASTER * NIVEAUX_VOLUME[this.#niveauVolume];
  }

  cyclerVolume() {
    this.#niveauVolume = (this.#niveauVolume + 1) % NIVEAUX_VOLUME.length;
    try {
      localStorage.setItem(CLE_VOLUME, String(this.#niveauVolume));
    } catch {}
    this.#appliquerVolume();
    this.jouer('clic'); // on entend tout de suite le nouveau niveau
  }

  basculerMuet() {
    this.#muet = !this.#muet;
    try {
      localStorage.setItem(CLE_MUET, this.#muet ? '1' : '0');
    } catch {}
    this.#appliquerVolume();
    if (!this.#muet) this.jouer('clic');
  }

  #debloquer() {
    if (!this.#ctx) {
      const Contexte = window.AudioContext || window.webkitAudioContext;
      if (!Contexte) return;
      this.#ctx = new Contexte();
      this.#master = this.#ctx.createGain();
      this.#appliquerVolume();
      const compresseur = this.#ctx.createDynamicsCompressor(); // évite la saturation quand tout tire en même temps
      this.#master.connect(compresseur);
      compresseur.connect(this.#ctx.destination);
      const n = this.#ctx.sampleRate;
      this.#bruit = this.#ctx.createBuffer(1, n, n);
      const donnees = this.#bruit.getChannelData(0);
      for (let i = 0; i < n; i++) donnees[i] = Math.random() * 2 - 1;
    }
    if (this.#ctx.state === 'suspended') this.#ctx.resume();
  }

  // ---------- Briques de base ----------
  // Note : fréquence f0 -> f1 en `duree` secondes, enveloppe attaque courte + extinction exponentielle
  #note(f0, f1, duree, type = 'square', volume = 0.2, delai = 0) {
    const ctx = this.#ctx;
    const t = ctx.currentTime + delai;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + duree);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain);
    gain.connect(this.#master);
    osc.start(t);
    osc.stop(t + duree + 0.02);
    this.#voix++;
    osc.onended = () => this.#voix--;
  }

  // Souffle : bruit filtré dont la fréquence de coupure glisse de f0 à f1
  #souffle(duree, f0, f1, volume = 0.2, filtre = 'lowpass', delai = 0, q = 1) {
    const ctx = this.#ctx;
    const t = ctx.currentTime + delai;
    const source = ctx.createBufferSource();
    source.buffer = this.#bruit;
    source.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filtre;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    source.connect(f);
    f.connect(gain);
    gain.connect(this.#master);
    source.start(t, Math.random() * 0.5);
    source.stop(t + duree + 0.02);
    this.#voix++;
    source.onended = () => this.#voix--;
  }

  // Petite variation de hauteur pour que les tirs répétés ne sonnent pas « mécaniques »
  #v(base, ampleur = 0.08) {
    return base * (1 + (Math.random() * 2 - 1) * ampleur);
  }

  // Arpège : liste de fréquences jouées l'une après l'autre
  #arpege(freqs, pas, duree, type = 'triangle', volume = 0.18) {
    freqs.forEach((f, i) => this.#note(f, f, duree, type, volume, i * pas));
  }

  // ---------- Catalogue de sons ----------
  // nom -> [délai minimal entre deux lectures (ms), fonction de synthèse]
  #sons = {
    // Tirs des tourelles
    tirBase: [60, () => { this.#note(this.#v(220), 90, 0.14, 'sawtooth', 0.16); this.#souffle(0.08, 1800, 400, 0.12); }],
    canon: [45, () => { this.#note(this.#v(520), 160, 0.09, 'square', 0.1); this.#souffle(0.05, 3000, 800, 0.06); }],
    sniper: [70, () => { this.#note(this.#v(900), 120, 0.22, 'sawtooth', 0.12); this.#souffle(0.18, 4500, 600, 0.1, 'bandpass'); }],
    critique: [70, () => { this.#note(1400, 300, 0.25, 'sawtooth', 0.14); this.#note(700, 200, 0.3, 'square', 0.1); }],
    rafale: [35, () => this.#note(this.#v(1100), 500, 0.04, 'square', 0.06)],
    braise: [45, () => { this.#souffle(0.1, 2500, 700, 0.1, 'bandpass', 0, 2); this.#note(this.#v(300), 150, 0.08, 'triangle', 0.06); }],
    mortier: [90, () => { this.#note(this.#v(130), 45, 0.3, 'sine', 0.3); this.#souffle(0.2, 900, 120, 0.16); }],
    foudre: [70, () => { this.#souffle(0.16, 6000, 900, 0.16, 'highpass'); this.#note(this.#v(1800), 200, 0.14, 'sawtooth', 0.1); }],
    nova: [120, () => { this.#note(180, 40, 0.5, 'sine', 0.34); this.#note(this.#v(500), 120, 0.4, 'triangle', 0.1); this.#souffle(0.35, 2400, 200, 0.12); }],
    // Monde 3 : Nexus et ses ennemis
    drone: [60, () => this.#note(this.#v(1500), 700, 0.07, 'sine', 0.07)],
    arc: [60, () => { this.#souffle(0.12, 7000, 1500, 0.12, 'highpass'); this.#note(this.#v(2200), 400, 0.1, 'sawtooth', 0.07); }],
    gel: [250, () => { this.#note(1400, 500, 0.45, 'sine', 0.12); this.#note(2100, 800, 0.4, 'triangle', 0.06, 0.05); this.#souffle(0.4, 5000, 1200, 0.07, 'highpass'); }],
    tirEnnemi: [60, () => this.#note(this.#v(380), 140, 0.12, 'sawtooth', 0.07)],
    nexusAchat: [60, () => this.#arpege([659, 880, 1175], 0.05, 0.1, 'square', 0.09)],
    surchauffe: [400, () => this.#souffle(0.5, 5000, 1500, 0.12, 'highpass')],

    // Impacts et morts
    impact: [40, () => this.#note(this.#v(260), 90, 0.05, 'triangle', 0.07)],
    explosion: [70, () => { this.#souffle(0.28, 1600, 120, 0.22); this.#note(this.#v(110), 40, 0.25, 'sine', 0.22); }],
    mort: [30, () => { this.#note(this.#v(420), 120, 0.14, 'square', 0.07); this.#souffle(0.1, 2800, 500, 0.08); }],
    mortBoss: [200, () => { this.#note(140, 30, 0.9, 'sawtooth', 0.22); this.#souffle(0.8, 1500, 80, 0.28); this.#note(70, 25, 1.1, 'sine', 0.3); }],

    // Base
    degatsBase: [150, () => { this.#note(this.#v(110), 55, 0.22, 'sawtooth', 0.25); this.#souffle(0.18, 700, 150, 0.2); }],
    bouclier: [150, () => { this.#note(900, 700, 0.12, 'sine', 0.12); this.#note(1350, 1000, 0.1, 'sine', 0.06); }],
    obusLancement: [300, () => { this.#souffle(0.5, 300, 4000, 0.18, 'bandpass', 0, 3); this.#note(200, 1200, 0.45, 'sawtooth', 0.08); }],
    obusImpact: [300, () => { this.#souffle(0.9, 1400, 60, 0.4); this.#note(90, 28, 0.8, 'sine', 0.45); this.#note(150, 40, 0.5, 'sawtooth', 0.12); }],
    soldat: [200, () => this.#arpege([523, 784], 0.06, 0.08, 'square', 0.08)],
    // Frappe orbitale : charge (ronronnement qui monte) -> départ -> sifflement de la chute -> impact
    obusCharge: [300, () => { this.#note(70, 380, 0.4, 'sawtooth', 0.09); this.#note(140, 760, 0.4, 'sine', 0.08); this.#souffle(0.4, 200, 2400, 0.06, 'bandpass', 0, 4); }],
    obusSifflement: [300, () => { this.#note(2600, 260, 0.38, 'sine', 0.1); this.#souffle(0.38, 5000, 500, 0.1, 'bandpass', 0, 5); }],
    alerte: [1200, () => { this.#note(880, 880, 0.12, 'square', 0.09); this.#note(660, 660, 0.14, 'square', 0.09, 0.16); }],

    // Construction et interface
    poser: [40, () => { this.#note(this.#v(330), 330, 0.07, 'square', 0.1); this.#note(this.#v(660), 660, 0.1, 'square', 0.1, 0.06); this.#souffle(0.05, 1200, 400, 0.08); }],
    ameliorer: [60, () => this.#arpege([523, 659, 784], 0.07, 0.12, 'triangle', 0.14)],
    elite: [300, () => { this.#arpege([523, 659, 784, 1047, 1319], 0.08, 0.3, 'triangle', 0.15); this.#note(262, 262, 0.7, 'sawtooth', 0.06); }],
    zone: [300, () => { this.#note(120, 480, 0.5, 'sawtooth', 0.12); this.#arpege([392, 587, 784], 0.1, 0.25, 'triangle', 0.13); }],
    surcharge: [200, () => { this.#note(150, 900, 0.5, 'sawtooth', 0.14); this.#note(300, 1800, 0.5, 'square', 0.06); this.#souffle(0.5, 400, 6000, 0.1, 'bandpass', 0, 2); }],
    refus: [120, () => { this.#note(190, 150, 0.12, 'square', 0.12); this.#note(150, 110, 0.16, 'square', 0.12, 0.1); }],
    clic: [30, () => this.#note(900, 700, 0.04, 'square', 0.06)],
    survol: [25, () => this.#note(1250, 1250, 0.025, 'square', 0.03)],
    vendre: [60, () => { this.#arpege([1319, 1760], 0.05, 0.1, 'square', 0.09); this.#souffle(0.06, 6000, 3000, 0.04, 'highpass'); }],
    deblocage: [800, () => { this.#arpege([523, 659, 784, 1047, 1319, 1568], 0.07, 0.3, 'triangle', 0.14); this.#souffle(0.7, 3000, 9000, 0.05, 'highpass', 0.1); }],
    pause: [100, () => this.#arpege([660, 440], 0.07, 0.1, 'triangle', 0.12)],
    reprise: [100, () => this.#arpege([440, 660], 0.07, 0.1, 'triangle', 0.12)],

    // Vagues et fin de partie
    vague: [500, () => { this.#note(196, 196, 0.35, 'sawtooth', 0.12); this.#note(294, 294, 0.5, 'sawtooth', 0.12, 0.2); this.#souffle(0.5, 600, 300, 0.05); }],
    vagueBoss: [500, () => { this.#note(98, 98, 0.9, 'sawtooth', 0.2); this.#note(104, 104, 0.9, 'sawtooth', 0.2, 0.3); this.#note(87, 87, 1.2, 'sawtooth', 0.22, 0.6); this.#souffle(1.2, 400, 90, 0.18); }],
    vagueFinie: [500, () => this.#arpege([523, 659, 784, 1047], 0.09, 0.22, 'triangle', 0.15)],
    gameOver: [1000, () => { this.#arpege([392, 330, 262, 196], 0.28, 0.5, 'sawtooth', 0.16); this.#note(65, 40, 1.6, 'sine', 0.3, 0.2); }],
    victoire: [1000, () => { this.#arpege([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.35, 'triangle', 0.17); this.#arpege([262, 330, 392, 523], 0.26, 0.6, 'sine', 0.12); }],
  };

  jouer(nom) {
    if (this.#muet || !this.#ctx || this.#ctx.state !== 'running' || this.#voix > Qualite.niveau.voix) return;
    const son = this.#sons[nom];
    if (!son) return;
    const maintenant = performance.now();
    if (maintenant - (this.#dernier[nom] ?? -Infinity) < son[0]) return;
    this.#dernier[nom] = maintenant;
    son[1]();
  }
}

export default new MoteurSon();
