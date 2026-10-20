import { FORMATS_DE_PIECE } from '@/lib/files/formats';

/**
 * **Les noms et les formats des fichiers du Mur** (chantier 0.66) — pur :
 * le serveur et les formulaires en partagent les règles.
 */
/** Le repère du texte qui place l'illustration : `![[illustration]]`. */
export const REPERE_D_ILLUSTRATION = 'illustration';

/** Les formats admis : ceux des pièces de publications, le SVG des figures, et les textes qu'un article met à disposition (Markdown, notebook, Python). */
export const FORMATS_DU_MUR: readonly string[] = [...FORMATS_DE_PIECE, 'svg', 'md', 'ipynb', 'py'];
export const TAILLE_MAX = 25 * 1024 * 1024;
export const FICHIERS_MAX = 30;

const extension = (nom: string) => /\.([A-Za-z0-9]+)$/.exec(nom)?.[1]?.toLowerCase() ?? '';

/** Le type d'un fichier, tiré de son extension — jamais de ce que déclare le navigateur. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  md: 'text/markdown; charset=utf-8',
  ipynb: 'application/x-ipynb+json',
  py: 'text/x-python; charset=utf-8'
};
export const typeDuNom = (nom: string) => TYPES[extension(nom)] ?? 'application/octet-stream';
export const estUneImage = (nom: string) => ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extension(nom));

/**
 * **Le nom d'un fichier joint**, tel que le texte l'appellera par `![[nom]]` :
 * sans crochets, barre ni dièse (que `![[…]]` ne lirait pas), ni barre
 * oblique ; une extension admise. Pur.
 */
export function nomDuFichier(voulu: string): string | null {
  const nom = voulu
    .normalize('NFC')
    .replace(/[[\]|#/\\\n\r\t]+/g, '-')
    .trim()
    .slice(0, 120);
  if (!nom || nom === REPERE_D_ILLUSTRATION || !FORMATS_DU_MUR.includes(extension(nom))) return null;
  return nom;
}
