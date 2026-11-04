import { composer } from '@/lib/sis/typst';

/**
 * **Les pages d'un PDF, et elles seules** (0.22.13) — ce qu'un élève reçoit
 * d'un énoncé déposé dont sa planche cite des pages (`![[sujet.pdf#3]]`).
 * Typst pose chaque page à sa taille, sans marge : l'extrait se lit comme
 * l'original.
 */
export async function extraireLesPages(octets: Buffer, pages: readonly number[]): Promise<Buffer> {
  const source = ['#set page(width: auto, height: auto, margin: 0pt)', ...pages.map((n, i) => `${i ? '#pagebreak()\n' : ''}#image("/source.pdf", page: ${Math.trunc(n)})`)].join('\n');
  return composer(source, 'pdf', { 'source.pdf': octets }, { images: false });
}
