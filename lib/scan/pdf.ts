/**
 * **Le PDF d'un scan** (chantier 0.27, lot 4) — les pages, une par feuille
 * A4, sans marge, chacune ajustée sans être déformée. Typst compose
 * (`composer`, `lib/sis/typst.ts`) : les images vont dans un dossier propre à
 * l'appel, effacé quoi qu'il arrive ; rien n'est gardé.
 */
import { composer } from '@/lib/sis/typst';

/** Une page : un PNG (texte) ou un JPEG (photo), à son poids de scan. */
export const POIDS_MAX_PAGE = 4 * 1024 * 1024;

/** Le format d'une page, à ses premiers octets — jamais à son nom. */
export function formatDeLaPage(octets: Buffer): 'jpg' | 'png' | null {
  if (octets.length > 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) return 'jpg';
  if (octets.length > 8 && octets.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  return null;
}

/**
 * La source Typst d'un scan dont les pages portent ces noms (`p1.png`,
 * `p2.jpg`…).
 *
 * - **A4** (le défaut) : chaque capture tient dans une feuille A4, centrée ;
 * - **ajustée** : la page garde la largeur d'une A4 et prend la hauteur de sa
 *   capture — un ticket, une demi-feuille ne flottent plus dans du blanc.
 */
export function sourceDuScan(noms: string[], ajustee = false): string {
  const pages = ajustee
    ? noms.map((nom) => `#image("/${nom}", width: 100%)`)
    : noms.map((nom) => `#align(center + horizon, image("/${nom}", width: 100%, height: 100%, fit: "contain"))`);
  const page = ajustee ? '#set page(width: 210mm, height: auto, margin: 0pt)' : '#set page(paper: "a4", margin: 0pt)';
  return [page, '#set document(title: "Scan")', pages.join('\n#pagebreak()\n')].join('\n');
}

export async function composerLeScan(pages: Array<{ octets: Buffer; format: 'jpg' | 'png' }>, ajustee = false): Promise<Buffer> {
  const noms = pages.map((p, i) => `p${i + 1}.${p.format}`);
  const fichiers = Object.fromEntries(pages.map((p, i) => [noms[i], p.octets]));
  // Les captures de l'usager, pas un document du centre : ni logo ni filigrane (0.04.6).
  return composer(sourceDuScan(noms, ajustee), 'pdf', fichiers, { images: false });
}
