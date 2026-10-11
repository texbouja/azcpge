/**
 * **Les pages d'un PDF, en images, dans le navigateur** (chantier 0.19) —
 * pour qu'une planche montre à l'écran la page qu'elle inclut
 * (`![[sujet.pdf#2]]`) sans passer par Typst.
 *
 * pdf.js se charge à la demande, comme dans *Fichiers*
 * (`components/files/pdf-mobile-viewer.tsx`), et reçoit les octets — pas une
 * adresse `blob:`, que la politique de contenu refuse à `connect-src`.
 * Chaque page devient une image PNG (une adresse d'objet, à libérer).
 */

/** La largeur de rendu d'une page, en pixels : nette à l'écran, légère en mémoire. */
const LARGEUR = 1400;
/** La surface d'une page au plus (iOS borne celle d'un canvas). */
const SURFACE_MAX = 4_000_000;

export async function pagesEnImages(blob: Blob, largeur = LARGEUR): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const tache = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const doc = await tache.promise;
  const urls: string[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      let echelle = largeur / base.width;
      const surface = base.width * echelle * base.height * echelle;
      if (surface > SURFACE_MAX) echelle *= Math.sqrt(SURFACE_MAX / surface);
      const vue = page.getViewport({ scale: echelle });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vue.width);
      canvas.height = Math.floor(vue.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvas, viewport: vue }).promise;
      const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
      if (png) urls.push(URL.createObjectURL(png));
      page.cleanup();
    }
  } finally {
    await tache.destroy().catch(() => {});
  }
  return urls;
}
