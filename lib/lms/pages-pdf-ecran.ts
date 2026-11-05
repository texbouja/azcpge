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

/** La marge autour de l'encre, en points de la page, et l'écart au blanc toléré (0.22.13). */
const MARGE = 12;
const SEUIL = 40;

/** Le canvas réduit au cadre de son encre, marge comprise ; le même s'il est blanc. */
function recadre(canvas: HTMLCanvasElement, echelle: number): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const { width: L, height: H } = canvas;
  const px = ctx.getImageData(0, 0, L, H).data;
  let x0 = L, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < L; x++) {
      const i = (y * L + x) * 4;
      if (px[i] < 255 - SEUIL || px[i + 1] < 255 - SEUIL || px[i + 2] < 255 - SEUIL) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return canvas;
  const m = Math.round(MARGE * echelle);
  const x = Math.max(0, x0 - m), y = Math.max(0, y0 - m);
  const w = Math.min(L, x1 + 1 + m) - x, h = Math.min(H, y1 + 1 + m) - y;
  const sortie = document.createElement('canvas');
  sortie.width = w;
  sortie.height = h;
  sortie.getContext('2d')?.drawImage(canvas, x, y, w, h, 0, 0, w, h);
  return sortie;
}

/** Au-delà, un PDF cité entier ne se recadre pas — la règle du serveur (`PAGES_RECADREES_AU_PLUS`). */
const PAGES_RECADREES_AU_PLUS = 12;

/**
 * `recadrer` : les pages (de 1) à réduire au cadre de leur encre — celles
 * qu'un énoncé cite —, ou `toutes`, pour un fichier cité entier.
 */
export async function pagesEnImages(blob: Blob, recadrer: ReadonlySet<number> | 'toutes' = new Set(), largeur = LARGEUR): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();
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
      const aRecadrer = recadrer === 'toutes' ? doc.numPages <= PAGES_RECADREES_AU_PLUS : recadrer.has(n);
      const rendu = aRecadrer ? recadre(canvas, echelle) : canvas;
      const png = await new Promise<Blob | null>((ok) => rendu.toBlob(ok, 'image/png'));
      if (png) urls.push(URL.createObjectURL(png));
      page.cleanup();
    }
  } finally {
    await tache.destroy().catch(() => {});
  }
  return urls;
}
