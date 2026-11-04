import sharp from 'sharp';
import { composer } from '@/lib/sis/typst';

/**
 * **Les pages d'un PDF, et elles seules** (0.22.13) — ce qu'un élève reçoit
 * d'un énoncé déposé dont sa planche cite des pages (`![[sujet.pdf#3]]`).
 *
 * **Chaque page, recadrée sur son encre** (lot 3, Sadik, 4 nov.) : Typst la
 * rend en PNG à 72 ppp — un pixel, un point —, `sharp` y mesure le cadre de
 * ce qui n'est pas blanc, et Typst recompose une page à la taille de ce cadre,
 * la page d'origine posée dessous, décalée. L'extrait reste vectoriel ; le
 * PNG ne sert qu'à mesurer. Un pied de page compte comme de l'encre.
 */
const MARGE = 12;
/** L'écart au blanc toléré : le grain d'un scan n'est pas de l'encre. */
const SEUIL = 40;

export interface Cadre {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  /** La page d'origine, en points. */
  page: { largeur: number; hauteur: number };
}

const SOURCE = 'source.pdf';
const pt = (n: number) => `${Math.round(n * 100) / 100}pt`;

/** Le cadre de l'encre d'une page, en points, marge comprise ; nul pour une page blanche. */
export async function cadreDeLaPage(octets: Buffer, page: number): Promise<Cadre | null> {
  const png = await composer(`#set page(width: auto, height: auto, margin: 0pt)\n#image("/${SOURCE}", page: ${Math.trunc(page)})`, 'png', { [SOURCE]: octets }, { images: false, ppi: 72 });
  const image = sharp(png).flatten({ background: '#ffffff' });
  const { width: L, height: H } = await image.metadata();
  if (!L || !H) return null;
  const { info } = await image
    .trim({ background: '#ffffff', threshold: SEUIL })
    .toBuffer({ resolveWithObject: true })
    .catch(() => ({ info: null }));
  // `sharp` rend un décalage négatif ; rien de rogné, la page est blanche ou pleine.
  if (!info || (info.width === L && info.height === H)) return info ? { x: 0, y: 0, largeur: L, hauteur: H, page: { largeur: L, hauteur: H } } : null;
  const x = Math.max(0, -(info.trimOffsetLeft ?? 0) - MARGE);
  const y = Math.max(0, -(info.trimOffsetTop ?? 0) - MARGE);
  return {
    x,
    y,
    largeur: Math.min(L - x, info.width + 2 * MARGE),
    hauteur: Math.min(H - y, info.height + 2 * MARGE),
    page: { largeur: L, hauteur: H }
  };
}

/** Une page recadrée, en Typst : la page d'origine posée à sa taille, décalée sous le cadre. */
function pageRecadree(n: number, c: Cadre | null): string {
  if (!c) return `#page(width: auto, height: auto, margin: 0pt)[#image("/${SOURCE}", page: ${Math.trunc(n)})]`;
  return `#page(width: ${pt(c.largeur)}, height: ${pt(c.hauteur)}, margin: 0pt)[#place(top + left, dx: ${pt(-c.x)}, dy: ${pt(-c.y)}, box(width: ${pt(c.page.largeur)}, height: ${pt(c.page.hauteur)}, image("/${SOURCE}", page: ${Math.trunc(n)}, width: 100%, height: 100%)))]`;
}

/** Les pages citées d'un PDF, chacune recadrée sur son encre, dans l'ordre. */
export async function extraireLesPages(octets: Buffer, pages: readonly number[]): Promise<Buffer> {
  const cadres = await Promise.all(pages.map((n) => cadreDeLaPage(octets, n).catch(() => null)));
  return composer(pages.map((n, i) => pageRecadree(n, cadres[i])).join('\n'), 'pdf', { [SOURCE]: octets }, { images: false });
}
