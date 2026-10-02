/**
 * **Le PDF d'un scan** (chantier 0.27, lot 4) — les pages, une par feuille
 * A4, sans marge, chacune ajustée sans être déformée. Typst compose
 * (`composer`, `lib/sis/typst.ts`) : les images vont dans un dossier propre à
 * l'appel, effacé quoi qu'il arrive ; rien n'est gardé.
 */
import { composer } from '@/lib/sis/typst';

/** Une page : un JPEG, à son poids de scan. */
export const POIDS_MAX_PAGE = 4 * 1024 * 1024;

/** Le JPEG commence par FF D8 FF : ce n'est pas l'extension qui le dit. */
export function estUnJpeg(octets: Buffer): boolean {
  return octets.length > 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff;
}

/** La source Typst d'un scan de `n` pages, nommées `p1.jpg`… */
export function sourceDuScan(n: number): string {
  const pages = Array.from({ length: n }, (_, i) =>
    `#align(center + horizon, image("/p${i + 1}.jpg", width: 100%, height: 100%, fit: "contain"))`
  );
  return ['#set page(paper: "a4", margin: 0pt)', '#set document(title: "Scan")', pages.join('\n#pagebreak()\n')].join('\n');
}

export async function composerLeScan(pages: Buffer[]): Promise<Buffer> {
  const fichiers = Object.fromEntries(pages.map((octets, i) => [`p${i + 1}.jpg`, octets]));
  return composer(sourceDuScan(pages.length), 'pdf', fichiers);
}
