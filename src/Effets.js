// Effets de « jus » purement visuels : secousse d'écran et flash rouge quand la base est touchée.
// Les secousses se coupent depuis le menu pause (accessibilité) ; le flash reste (il n'y a pas de mouvement).

const CLE = 'defendsLaBaseSecousses';
const MAX_SECOUSSE = 14;

class GestionEffets {
  secousse = 0; // amplitude courante (retombe toute seule)
  flash = 0; // 0 -> 1 : voile rouge après un coup sur la base
  actif = (() => {
    try {
      return localStorage.getItem(CLE) !== '0';
    } catch {
      return true;
    }
  })();

  secouer(force) {
    if (this.actif) this.secousse = Math.min(MAX_SECOUSSE, this.secousse + force);
  }

  flasher(force) {
    this.flash = Math.min(1, this.flash + force);
  }

  // À appeler une fois par image affichée
  avancer() {
    this.secousse = this.secousse < 0.15 ? 0 : this.secousse * 0.86;
    this.flash = this.flash < 0.02 ? 0 : this.flash * 0.9;
  }

  // Décalage aléatoire de la caméra pour cette image
  get decalage() {
    if (this.secousse === 0) return { x: 0, y: 0 };
    return { x: (Math.random() * 2 - 1) * this.secousse, y: (Math.random() * 2 - 1) * this.secousse };
  }

  basculer() {
    this.actif = !this.actif;
    if (!this.actif) this.secousse = 0;
    try {
      localStorage.setItem(CLE, this.actif ? '1' : '0');
    } catch {}
  }
}

export default new GestionEffets();
