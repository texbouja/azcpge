import { nomPourLeDrive } from '@/lib/lms/fichiers';

/** Un document d'un article (0.36.2) : son chemin dans le dossier de sa copie (`cours.md`, `annexes/rappels.md`), son texte. */
export interface PageEcrite {
  chemin: string;
  texte: string;
}

/** Un chemin de page sûr : des segments sans `.`/`..` ni vide, un `.md` au bout. Nul sinon. Pur. */
export function cheminDePage(voulu: string): string | null {
  const segments = voulu.replace(/\\/g, '/').split('/').map((s) => s.trim());
  if (!segments.length || segments.some((s) => !s || s === '.' || s === '..')) return null;
  const chemin = segments.map(nomPourLeDrive).join('/');
  return /\.md$/i.test(chemin) ? chemin : `${chemin}.md`;
}

/** Le document d'un article sans chemin : son titre, `/` compris, en un seul nom. Pur. */
export const cheminDuTitre = (titre: string): string => cheminDePage(nomPourLeDrive(titre.slice(0, 120))) ?? 'article.md';
