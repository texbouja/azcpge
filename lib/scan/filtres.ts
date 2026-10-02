/**
 * **Les filtres du scanner** (chantier 0.27, lot 3) — sur les pixels d'une
 * page redressée, dans le navigateur, avant la compression.
 *
 * - `texte` (le défaut, Sadik) : noir et blanc par **seuil adaptatif** — chaque
 *   pixel se compare à la moyenne de son voisinage, si bien qu'une ombre ou un
 *   éclairage inégal ne noircit pas la page. Le plus lisible, le plus léger ;
 * - `gris` : la luminance, contraste étiré ;
 * - `couleur` : la photo, contraste étiré.
 *
 * Fonctions pures sur un tampon RGBA : elles s'éprouvent sans navigateur.
 */
export type Filtre = 'texte' | 'gris' | 'couleur';
export const FILTRES: Filtre[] = ['texte', 'gris', 'couleur'];

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const luminance = (r: number, v: number, b: number) => 0.299 * r + 0.587 * v + 0.114 * b;

/** Étire les valeurs entre les 1 % les plus sombres et les 1 % les plus clairs. */
function etirer(valeurs: Float32Array): (x: number) => number {
  const histo = new Uint32Array(256);
  for (const x of valeurs) histo[Math.max(0, Math.min(255, Math.round(x)))]++;
  const seuil = valeurs.length * 0.01;
  let bas = 0;
  for (let n = 0; bas < 255 && n + histo[bas] < seuil; bas++) n += histo[bas];
  let haut = 255;
  for (let n = 0; haut > 0 && n + histo[haut] < seuil; haut--) n += histo[haut];
  if (haut <= bas) return (x) => x;
  const echelle = 255 / (haut - bas);
  return (x) => (x - bas) * echelle;
}

/** Applique un filtre sur place. */
export function filtrer(page: Pixels, filtre: Filtre): void {
  const { data, width, height } = page;
  const n = width * height;
  const gris = new Float32Array(n);
  for (let i = 0; i < n; i++) gris[i] = luminance(data[4 * i], data[4 * i + 1], data[4 * i + 2]);

  if (filtre === 'couleur') {
    const f = etirer(gris);
    for (let i = 0; i < n; i++) {
      const l = gris[i] || 1;
      const k = f(gris[i]) / l;
      data[4 * i] = data[4 * i] * k;
      data[4 * i + 1] = data[4 * i + 1] * k;
      data[4 * i + 2] = data[4 * i + 2] * k;
    }
    return;
  }

  if (filtre === 'gris') {
    const f = etirer(gris);
    for (let i = 0; i < n; i++) data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = f(gris[i]);
    return;
  }

  // `texte` : seuil adaptatif (moyenne locale par image intégrale, méthode de
  // Bradley) — fenêtre d'un seizième de la largeur, un pixel est noir s'il est
  // plus sombre de 12 % que son voisinage.
  const integrale = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let ligne = 0;
    for (let x = 0; x < width; x++) {
      ligne += gris[y * width + x];
      integrale[(y + 1) * (width + 1) + x + 1] = integrale[y * (width + 1) + x + 1] + ligne;
    }
  }
  const demi = Math.max(4, Math.floor(width / 32));
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - demi), y1 = Math.min(height - 1, y + demi);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - demi), x1 = Math.min(width - 1, x + demi);
      const aire = (x1 - x0 + 1) * (y1 - y0 + 1);
      const somme =
        integrale[(y1 + 1) * (width + 1) + x1 + 1] -
        integrale[y0 * (width + 1) + x1 + 1] -
        integrale[(y1 + 1) * (width + 1) + x0] +
        integrale[y0 * (width + 1) + x0];
      const i = y * width + x;
      const v = gris[i] * aire < somme * 0.88 ? 0 : 255;
      data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = v;
    }
  }
}

/** La plus grande dimension d'une page, en pixels, avant compression. */
export const COTE_MAX = 1700;

/** Les dimensions ramenées sous `COTE_MAX`, proportions gardées. */
export function borner(largeur: number, hauteur: number, cote = COTE_MAX): { largeur: number; hauteur: number } {
  const k = Math.min(1, cote / Math.max(largeur, hauteur));
  return { largeur: Math.round(largeur * k), hauteur: Math.round(hauteur * k) };
}

/** La qualité JPEG d'un filtre photographique. */
export const QUALITE: Record<Filtre, number> = { texte: 1, gris: 0.6, couleur: 0.7 };

/**
 * **Le format d'une page** : PNG pour le texte, JPEG pour le reste. Une page
 * en noir et blanc pèse six fois moins en PNG qu'en JPEG (mesuré : 49 Ko
 * contre 308 Ko pour une page A4 de texte), et Typst garde cette compression
 * dans le PDF ; le JPEG reste le bon format d'une photo.
 */
export const FORMAT: Record<Filtre, 'image/png' | 'image/jpeg'> = { texte: 'image/png', gris: 'image/jpeg', couleur: 'image/jpeg' };
