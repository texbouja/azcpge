/**
 * **Le limiteur de requêtes simultanées** (incident du 13 oct. 2026) —
 * Stalwart refuse, au-delà de `maxConcurrentRequests` (4 par défaut), les
 * requêtes d'un compte qui se chevauchent. L'ouverture du courrier en lance
 * une douzaine d'un coup : tant que Stalwart répond vite, elles ne se
 * chevauchent pas ; dès qu'il ralentit (une grosse boîte, l'heure de pointe),
 * les deux tiers sont refusés, les reprises s'épuisent, et la boîte paraît
 * vide. Un onglet n'en fait donc jamais partir plus que le plafond annoncé :
 * les autres attendent leur tour, dans l'ordre.
 *
 * Pur : ni réseau, ni DOM.
 */
export class Limiteur {
  private enVol = 0;
  private readonly file: Array<() => void> = [];

  /** `plafond` se lit à chaque départ : la session peut l'annoncer après coup. */
  constructor(private readonly plafond: () => number) {}

  async run<T>(envoyer: () => Promise<T>): Promise<T> {
    if (this.enVol >= Math.max(1, this.plafond())) await new Promise<void>((tour) => this.file.push(tour));
    this.enVol++;
    try {
      return await envoyer();
    } finally {
      this.enVol--;
      this.file.shift()?.();
    }
  }

  /** Combien partent ou attendent : pour les épreuves. */
  get charge(): { enVol: number; enAttente: number } {
    return { enVol: this.enVol, enAttente: this.file.length };
  }
}
