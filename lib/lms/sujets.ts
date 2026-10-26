import { separerEntete } from '@/lib/lms/entete';

/**
 * **Les sujets de concours** (chantier 0.64) — dans Files, leur seule
 * source : `Sujets de concours/<Matière>/<un dossier par sujet>/`. Un sujet
 * est un dossier qui porte un `Sujet.md` : son en-tête est la fiche, son
 * corps — s'il en a un — le texte rendu *Sur site* ; chaque PDF du dossier
 * est un autre lien de la carte. Les deux se cumulent.
 *
 * Pur : ni base, ni Files.
 */
export const CLE_RACINE = 'racine:SujetsDeConcours';
export const NOM_DE_LA_RACINE = 'Sujets de concours';
/** Les matières que la tâche pose ; une autre s'ajoute par son dossier. */
export const MATIERES_DES_SUJETS = ['Mathématiques'] as const;
export const FICHE = /^sujet\.md$/i;

export interface FicheDeSujet {
  /** Le nœud du dossier du sujet. */
  id: string;
  matiere: string;
  concours: string;
  filiere: string | null;
  session: number;
  epreuve: string;
  titre: string | null;
  /** Ce que le sujet traite, en quelques lignes (0.64.1) ; un sujet publié avant n'en a pas. */
  resume: string | null;
  /** L'adresse du centre du rédacteur des solutions. */
  redacteur: string | null;
  chapitres: string[];
}

export interface FichierDuSujet {
  noeud: string;
  nom: string;
  type: string | null;
  blobId: string;
}

export interface Sujet {
  fiche: FicheDeSujet;
  /** Le nœud du `Sujet.md` quand il a un corps : le lien *Sur site*. */
  surSite: string | null;
  /** Les PDF du dossier, dans l'ordre de leurs noms. */
  fichiers: FichierDuSujet[];
}

/** Un nœud de Files, tel que la lecture le donne. */
export interface NoeudLu {
  id: string;
  name: string;
  parentId: string | null;
  blobId?: string | null;
  type?: string | null;
}

const chaine = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);
const liste = (v: unknown): string[] => (Array.isArray(v) ? v.map(chaine).filter((x): x is string => !!x) : []);

/** `Mathématiques` → `mathematiques` : l'identifiant d'une matière, celui de son adresse. Pur. */
export const idDeLaMatiere = (nom: string): string =>
  nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

/** **La fiche d'un sujet**, lue dans l'en-tête de son `Sujet.md` ; nulle sans concours, session ni épreuve. Pur. */
export function lireLaFiche(id: string, matiere: string, markdown: string): { fiche: FicheDeSujet; corps: string } | null {
  const { entete, corps } = separerEntete(markdown.replace(/\r\n?/g, '\n'));
  const d = entete?.donnees ?? {};
  const concours = chaine(d.concours);
  const epreuve = chaine(d.epreuve);
  const session = Number(d.session);
  if (!concours || !epreuve || !Number.isInteger(session) || session < 1900) return null;
  const redacteur = chaine(d.redacteur)?.toLowerCase() ?? null;
  return {
    fiche: {
      id,
      matiere,
      concours,
      filiere: chaine(d.filiere),
      session,
      epreuve,
      titre: chaine(d.titre),
      resume: chaine(d.resume),
      redacteur: redacteur && /^[^\s@]+@[^\s@]+$/.test(redacteur) ? redacteur : null,
      chapitres: liste(d.chapitres)
    },
    corps: corps.trim()
  };
}

const estUnPdf = (n: NoeudLu) => n.type === 'application/pdf' || /\.pdf$/i.test(n.name);

/** L'ordre des sujets : la session la plus récente, puis le concours, puis l'épreuve. Pur. */
export function comparerLesSujets(a: FicheDeSujet, b: FicheDeSujet): number {
  return b.session - a.session || a.concours.localeCompare(b.concours, 'fr') || a.epreuve.localeCompare(b.epreuve, 'fr', { numeric: true });
}

export interface Matiere {
  id: string;
  nom: string;
  sujets: Sujet[];
}

/**
 * **Les sujets de toutes les matières**, lus dans l'arbre de la racine :
 * `texteDe` donne le texte d'un `Sujet.md`. Une matière sans sujet n'est
 * pas rendue. Pur, au texte près.
 */
export async function lesSujets(racine: string, noeuds: readonly NoeudLu[], texteDe: (n: NoeudLu) => Promise<string | null>): Promise<Matiere[]> {
  const enfants = (parent: string) => noeuds.filter((n) => n.parentId === parent);
  const dossiers = (parent: string) => enfants(parent).filter((n) => !n.blobId);
  const matieres: Matiere[] = [];
  for (const m of dossiers(racine)) {
    const id = idDeLaMatiere(m.name);
    const sujets = (
      await Promise.all(
        dossiers(m.id).map(async (d): Promise<Sujet | null> => {
          const contenu = enfants(d.id);
          const md = contenu.find((n) => n.blobId && FICHE.test(n.name));
          const texte = md ? await texteDe(md) : null;
          const lu = texte === null ? null : lireLaFiche(d.id, id, texte);
          if (!lu || !md) return null;
          const fichiers = contenu
            .filter((n) => n.blobId && estUnPdf(n))
            .map((n) => ({ noeud: n.id, nom: n.name, type: n.type ?? 'application/pdf', blobId: n.blobId as string }))
            .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
          return { fiche: lu.fiche, surSite: lu.corps ? md.id : null, fichiers };
        })
      )
    )
      .filter((s): s is Sujet => !!s)
      .sort((a, b) => comparerLesSujets(a.fiche, b.fiche));
    if (sujets.length) matieres.push({ id, nom: m.name, sujets });
  }
  return matieres.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
