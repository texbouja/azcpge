import { cheminDe, reel, type FichiersMontres } from '@/lib/files/montres';

/**
 * **Ce qu'un import peut lire dans *Fichiers*** (chantier 0.13.3, lot 1) :
 * les fichiers d'un format qu'il sait lire, les siens et ceux qu'on lui
 * partage, le plus récent en tête (Sadik, 11 oct.).
 */

/**
 * Ce qu'un écran sait recevoir, et rien d'autre : la porte n'est pas un
 * téléchargeur. Les imports (0.13.3) ; les pièces d'une publication
 * (0.13.4) — un PDF, une image, un document de bureau.
 */
export const FORMATS_DE_PIECE = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp'] as const;
export const FORMATS_D_IMPORT = [...new Set(['xlsx', 'csv', 'vcf', 'ics', ...FORMATS_DE_PIECE])] as readonly string[];
export type FormatDImport = string;

/** 20 Mo au plus (Sadik, 11 oct.) : un colloscope en pèse moins d'un. */
export const TAILLE_MAX = 20 * 1024 * 1024;

export interface FichierAImporter {
  /** `nœud`, ou `compte:nœud` pour un fichier partagé. */
  id: string;
  nom: string;
  /** Le dossier, depuis la racine de *Fichiers* : `''`, `Scolarité/2026`, `Partagés/…`. */
  chemin: string;
  taille: number;
  /** L'instant ISO de la dernière modification, s'il est connu. */
  modifie: string | null;
}

/** Les formats demandés, parmi ceux d'import ; les autres sont ignorés. */
export function lireLesFormats(brut: string | null): FormatDImport[] {
  const voulus = new Set((brut ?? '').toLowerCase().split(',').map((f) => f.trim().replace(/^\./, '')));
  return FORMATS_D_IMPORT.filter((f) => voulus.has(f));
}

export const formatDe = (nom: string): string => nom.split('.').pop()?.toLowerCase() ?? '';

/** Les fichiers de ces formats, le plus récent en tête, puis par nom. Pur. */
export function fichiersAImporter(f: FichiersMontres, formats: readonly string[]): FichierAImporter[] {
  const voulus = new Set(formats);
  return f.noeuds
    .filter((n) => n.blobId && voulus.has(formatDe(n.name)))
    .flatMap((n) => {
      const chemin = cheminDe(f, n.parentId, reel(f, n.id).compte);
      return chemin === null ? [] : [{ id: n.id, nom: n.name, chemin, taille: n.size ?? 0, modifie: n.modified ?? null }];
    })
    .sort((a, b) => (b.modifie ?? '').localeCompare(a.modifie ?? '') || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}
