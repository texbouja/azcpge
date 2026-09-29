import { logger } from '@/lib/logger';

/**
 * **Le nombre de pages d'un PDF déposé** (0.22, lot 6). Typst place une page
 * de PDF comme une image (`image(…, page: n)`), mais ne sait pas dire combien
 * il y en a : pdf.js le lit, côté serveur, sans rien rendre.
 *
 * Rend le nombre, ou la raison pour laquelle le PDF ne se lit pas — elle se
 * montre au colleur comme une donnée, et se consigne.
 */
export async function pagesDuPdf(octets: Buffer): Promise<{ pages: number } | { raison: string }> {
  try {
    // pdf.js construit un `DOMMatrix` dès son chargement ; hors navigateur il
    // l'emprunte à `@napi-rs/canvas`, absent de l'image. Compter les pages ne
    // rend rien : une classe vide suffit à le charger.
    (globalThis as { DOMMatrix?: unknown }).DOMMatrix ??= class DOMMatrix {};
    // Chargé à l'exécution depuis node_modules, hors du bundle (next.config.ts).
    const { getDocument } = (await import(/* webpackIgnore: true */ 'pdfjs-dist/legacy/build/pdf.mjs')) as typeof import('pdfjs-dist/legacy/build/pdf.mjs');
    const chargement = getDocument({ data: new Uint8Array(octets), useSystemFonts: false, verbosity: 0 });
    const pages = (await chargement.promise).numPages;
    await chargement.destroy();
    return { pages };
  } catch (e) {
    const raison = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    logger.warn('SIS : PDF déposé illisible', { raison });
    return { raison };
  }
}
