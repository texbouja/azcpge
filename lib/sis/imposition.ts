import { composer } from '@/lib/sis/typst';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';
import { sourceDeLImposition } from '@/lib/sis/planche';
import type { FormatDesPlanches } from '@/lib/sis/format-des-planches';

/**
 * **La feuille imposée** (0.22.10) — le PDF des cases, posé `par` par
 * feuille. À une par feuille, la case est la feuille : rien à poser.
 */
export async function imposer(cases: Buffer, format: FormatDesPlanches): Promise<Buffer> {
  if (format.par === 1) return cases;
  const lu = await pagesDuPdf(cases);
  if ('raison' in lu) throw new Error(`Imposition : ${lu.raison}`);
  return composer(sourceDeLImposition('/cases.pdf', lu.pages, format), 'pdf', { 'cases.pdf': cases });
}

