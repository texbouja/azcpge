/**
 * **L'exécution des cellules d'un texte** (chantier 0.70.1) — le côté socle
 * de la page d'exécution de `py.mpstar.ma` : un cadre caché, créé au premier
 * ▶, qui reçoit le code et rend les sorties en données. Le code de l'élève
 * s'exécute là-bas, jamais dans la page du socle.
 *
 * Les cellules d'un texte partagent un même Python : une variable définie
 * plus haut sert plus bas. Elles s'exécutent une à une, dans l'ordre où on
 * les lance. *Interrompre* relance le Python de la page : son état est perdu,
 * le compte des exécutions repart.
 */
export type GenreDeSortie = 'flux' | 'erreur-flux' | 'texte' | 'latex' | 'svg' | 'png' | 'markdown' | 'erreur';
export interface Sortie {
  genre: GenreDeSortie;
  texte: string;
}
export type Issue = 'ok' | 'erreur' | 'interrompue';

interface Demande {
  id: string;
  code: string;
  surSortie: (s: Sortie) => void;
  surDebut: (numero: number) => void;
  fin: (issue: Issue) => void;
}

const GENRES = new Set<GenreDeSortie>(['flux', 'erreur-flux', 'texte', 'latex', 'svg', 'png', 'markdown', 'erreur']);

export class Execution {
  private cadre: HTMLIFrameElement | null = null;
  private pret: Promise<void> | null = null;
  private readonly origine: string;
  private file: Demande[] = [];
  private enCours: Demande | null = null;
  private compte = 0;
  private suite = 0;
  private readonly ecouter = (e: MessageEvent) => this.recevoir(e);

  constructor(private readonly url: string) {
    this.origine = new URL(url).origin;
  }

  /** Lance une cellule ; la promesse se tient à sa fin, quelle qu'elle soit. */
  executer(code: string, rappels: Pick<Demande, 'surSortie' | 'surDebut'>): Promise<Issue> {
    return new Promise((fin) => {
      this.file.push({ id: `c${++this.suite}`, code, ...rappels, fin });
      void this.avancer();
    });
  }

  /** Arrête tout : la cellule en cours, celles qui attendent ; le Python repart de zéro. */
  interrompre() {
    if (!this.cadre?.contentWindow) return;
    this.cadre.contentWindow.postMessage({ type: 'interrompre' }, this.origine);
    this.terminerTout('interrompue');
    this.compte = 0;
  }

  get occupe() {
    return !!this.enCours || this.file.length > 0;
  }

  fermer() {
    this.terminerTout('interrompue');
    window.removeEventListener('message', this.ecouter);
    this.cadre?.remove();
    this.cadre = null;
    this.pret = null;
  }

  private ouvrir(): Promise<void> {
    this.pret ??= new Promise((resoudre) => {
      window.addEventListener('message', this.ecouter);
      const cadre = document.createElement('iframe');
      // Un Worker exige l'origine de sa page : le cadre garde la sienne, qui
      // n'est pas celle du socle (prd/0.70.1, relevé § 4).
      cadre.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      cadre.setAttribute('aria-hidden', 'true');
      cadre.tabIndex = -1;
      cadre.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
      this.surPrete = resoudre;
      cadre.src = this.url;
      document.body.append(cadre);
      this.cadre = cadre;
    });
    return this.pret;
  }

  private surPrete: (() => void) | null = null;

  private async avancer() {
    if (this.enCours || !this.file.length) return;
    await this.ouvrir();
    if (this.enCours || !this.file.length) return;
    const d = this.file.shift()!;
    this.enCours = d;
    d.surDebut(++this.compte);
    this.cadre?.contentWindow?.postMessage({ type: 'executer', id: d.id, code: d.code }, this.origine);
  }

  private recevoir(e: MessageEvent) {
    if (e.origin !== this.origine || e.source !== this.cadre?.contentWindow) return;
    const m = e.data as { type?: string; id?: string; genre?: string; texte?: string; ok?: boolean };
    if (m?.type === 'prete') {
      this.surPrete?.();
      this.surPrete = null;
      return;
    }
    const d = this.enCours;
    if (!d || m.id !== d.id) return;
    if (m.type === 'sortie' && GENRES.has(m.genre as GenreDeSortie) && typeof m.texte === 'string') {
      d.surSortie({ genre: m.genre as GenreDeSortie, texte: m.texte });
    } else if (m.type === 'fini') {
      this.enCours = null;
      d.fin(m.ok ? 'ok' : 'erreur');
      void this.avancer();
    }
  }

  private terminerTout(issue: Issue) {
    const toutes = [...(this.enCours ? [this.enCours] : []), ...this.file];
    this.enCours = null;
    this.file = [];
    for (const d of toutes) d.fin(issue);
  }
}
