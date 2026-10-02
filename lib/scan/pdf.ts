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

/** La source Typst d'un scan dont les pages portent ces noms (`p1.png`, `p2.jpg`…). */
export function sourceDuScan(noms: string[]): string {
  const pages = noms.map((nom) => `#align(center + horizon, image("/${nom}", width: 100%, height: 100%, fit: "contain"))`);
  return ['#set page(paper: "a4", margin: 0pt)', '#set document(title: "Scan")', pages.join('\n#pagebreak()\n')].join('\n');
}

export async function composerLeScan(pages: Array<{ octets: Buffer; format: 'jpg' | 'png' }>): Promise<Buffer> {
  const noms = pages.map((p, i) => `p${i + 1}.${p.format}`);
  const fichiers = Object.fromEntries(pages.map((p, i) => [noms[i], p.octets]));
  return composer(sourceDuScan(noms), 'pdf', fichiers);
}
