import { separerEntete } from '@/lib/lms/entete';
import { idDeLaMatiere, type FichierDuSujet, type NoeudLu } from '@/lib/lms/sujets';

/**
 * **Les programmes officiels marocains** (chantier 0.38.1) — des PDF, tels
 * que le Ministère les publie, en deux formats : `Impression.pdf`,
 * `Écran.pdf`. Ils vivent dans *Files*, seule source, sous
 * `Programmes/Maroc/<matière>/<classe>/`, avec leur fiche, `Programme.md`,
 * dont l'en-tête porte la description (`description: …`). Une carte par
 * dossier de classe, ses PDF en pastilles, comme un sujet de concours.
 */
export const DOSSIER_MAROC = 'Maroc';
const FICHE = /^programme\.md$/i;

/** Les classes du centre que couvrent les programmes, et leur année. */
export const CLASSES_MAROC: Record<string, number> = { MPSI: 1, MP: 2 };

/** L'ordre des cartes : les sciences, puis les langues. */
const ORDRE = ['Mathématiques', 'Physique', 'Chimie', "Sciences industrielles de l'ingénieur", 'Informatique', 'Français', 'Culture arabe et traduction', 'Anglais'];

export interface ProgrammeMarocain {
  /** `mathematiques-mpsi`. */
  id: string;
  matiere: string;
  classe: string;
  /** 1ʳᵉ ou 2ᵉ année. */
  niveau: number;
  /** La ligne de la carte, lue dans `Programme.md` ; nulle sans fiche. */
  description: string | null;
  /** Les PDF du dossier, dans l'ordre de leurs noms : `Écran`, `Impression`. */
  fichiers: FichierDuSujet[];
}

const estUnPdf = (n: NoeudLu) => n.type === 'application/pdf' || /\.pdf$/i.test(n.name);

/** La description d'une fiche : son en-tête, `description: …`. Pur. */
export function descriptionDeLaFiche(texte: string): string | null {
  const v = separerEntete(texte.replace(/\r\n?/g, '\n')).entete?.donnees?.description;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/**
 * **Les programmes du dossier `Maroc/`** sous la racine des programmes ;
 * vide sans lui. `texteDe` donne le texte d'une fiche. Pur, au texte près.
 */
export async function lesProgrammesMarocains(racine: string, noeuds: readonly NoeudLu[], texteDe: (n: NoeudLu) => Promise<string | null>): Promise<ProgrammeMarocain[]> {
  const maroc = noeuds.find((n) => n.parentId === racine && !n.blobId && n.name === DOSSIER_MAROC);
  if (!maroc) return [];
  const dossiers = (parent: string) => noeuds.filter((n) => n.parentId === parent && !n.blobId);
  const lus = await Promise.all(
    dossiers(maroc.id).flatMap((matiere) =>
      dossiers(matiere.id).map(async (classe): Promise<ProgrammeMarocain | null> => {
        const niveau = CLASSES_MAROC[classe.name];
        if (!niveau) return null;
        const contenu = noeuds.filter((n) => n.parentId === classe.id && n.blobId);
        const fichiers = contenu
          .filter(estUnPdf)
          .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
          .map((n) => ({ noeud: n.id, nom: n.name, type: 'application/pdf', blobId: n.blobId as string }));
        if (!fichiers.length) return null;
        const fiche = contenu.find((n) => FICHE.test(n.name));
        const texte = fiche ? await texteDe(fiche) : null;
        return {
          id: `${idDeLaMatiere(matiere.name).replace(/_/g, '-')}-${classe.name.toLowerCase()}`,
          matiere: matiere.name,
          classe: classe.name,
          niveau,
          description: texte ? descriptionDeLaFiche(texte) : null,
          fichiers,
        };
      })
    )
  );
  const rang = (m: string) => (ORDRE.includes(m) ? ORDRE.indexOf(m) : ORDRE.length);
  return lus
    .filter((p): p is ProgrammeMarocain => !!p)
    .sort((a, b) => a.niveau - b.niveau || rang(a.matiere) - rang(b.matiere) || a.matiere.localeCompare(b.matiere, 'fr'));
}
