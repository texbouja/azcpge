import { idDeLaMatiere, type FichierDuSujet, type NoeudLu } from '@/lib/lms/sujets';

/**
 * **Les programmes officiels marocains** (chantier 0.38.1) — des PDF, tels
 * que le Ministère les publie, en deux formats : `A4.pdf` pour l'impression,
 * `Écran.pdf` pour la lecture. Ils vivent dans *Files*, seule source, sous
 * `Programmes/Maroc/<matière>/<classe>/`, et héritent du partage de
 * *Programmes*. Une carte par dossier de classe, ses PDF en pastilles, comme
 * un sujet de concours.
 */
export const DOSSIER_MAROC = 'Maroc';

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
  /** Les PDF du dossier : `A4`, puis `Écran`. */
  fichiers: FichierDuSujet[];
}

const estUnPdf = (n: NoeudLu) => n.type === 'application/pdf' || /\.pdf$/i.test(n.name);

/** **Les programmes du dossier `Maroc/`** sous la racine des programmes ; vide sans lui. Pur. */
export function lesProgrammesMarocains(racine: string, noeuds: readonly NoeudLu[]): ProgrammeMarocain[] {
  const maroc = noeuds.find((n) => n.parentId === racine && !n.blobId && n.name === DOSSIER_MAROC);
  if (!maroc) return [];
  const dossiers = (parent: string) => noeuds.filter((n) => n.parentId === parent && !n.blobId);
  const programmes: ProgrammeMarocain[] = [];
  for (const matiere of dossiers(maroc.id)) {
    for (const classe of dossiers(matiere.id)) {
      const niveau = CLASSES_MAROC[classe.name];
      if (!niveau) continue;
      const fichiers = noeuds
        .filter((n) => n.parentId === classe.id && n.blobId && estUnPdf(n))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
        .map((n) => ({ noeud: n.id, nom: n.name, type: 'application/pdf', blobId: n.blobId as string }));
      if (!fichiers.length) continue;
      programmes.push({ id: `${idDeLaMatiere(matiere.name).replace(/_/g, '-')}-${classe.name.toLowerCase()}`, matiere: matiere.name, classe: classe.name, niveau, fichiers });
    }
  }
  const rang = (m: string) => (ORDRE.includes(m) ? ORDRE.indexOf(m) : ORDRE.length);
  return programmes.sort((a, b) => a.niveau - b.niveau || rang(a.matiere) - rang(b.matiere) || a.matiere.localeCompare(b.matiere, 'fr'));
}
