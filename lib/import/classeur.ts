import { strFromU8, unzipSync } from 'fflate';

/**
 * **Les feuilles d'un classeur XLSX, et seulement les actives.**
 *
 * Un classeur garde la trace de feuilles masquées que l'utilisateur ne voit
 * plus dans son tableur — sept sur douze dans le colloscope du centre. La
 * bibliothèque de lecture ne dit pas l'état d'une feuille (mesuré, 0.13
 * lot 1) : il se lit ici, dans `xl/workbook.xml`, attribut `state`.
 */
const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITES[e]
  );

export function feuillesActives(octets: Uint8Array): string[] {
  const parties = unzipSync(octets, { filter: (f) => f.name === 'xl/workbook.xml' });
  const classeur = parties['xl/workbook.xml'];
  if (!classeur) return [];
  const xml = strFromU8(classeur);
  const feuilles: string[] = [];
  for (const balise of xml.match(/<(?:\w+:)?sheet\b[^>]*>/g) ?? []) {
    const nom = /\bname="([^"]*)"/.exec(balise)?.[1];
    const etat = /\bstate="([^"]*)"/.exec(balise)?.[1] ?? 'visible';
    if (nom !== undefined && etat === 'visible') feuilles.push(decoder(nom));
  }
  return feuilles;
}

/** Les lignes des feuilles choisies. La bibliothèque ne se charge qu'ici. */
export async function lireFeuilles(fichier: Blob, noms: string[]): Promise<Array<{ nom: string; lignes: unknown[][] }>> {
  const { default: lireClasseur } = await import('read-excel-file/browser');
  const toutes = await lireClasseur(fichier);
  return toutes.filter((f) => noms.includes(f.sheet)).map((f) => ({ nom: f.sheet, lignes: f.data as unknown[][] }));
}
