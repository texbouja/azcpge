/**
 * **Les fichiers qu'un texte appelle** (0.32.4) — `![[nom]]` et
 * `![légende](nom)` —, parmi ceux de son dossier : ce qui part avec lui
 * quand il est publié. Une page de planche (`![[nom#2]]`) n'en est pas. Pur.
 */
export function fichiersAppeles(texte: string, noms: readonly string[]): string[] {
  const appeles = new Set<string>();
  // La taille (`|300`, 0.32.12) ne fait pas partie du nom.
  for (const m of texte.matchAll(/!\[\[([^\]#|\n]+)(?:\|[^\]\n]*)?\]\]/g)) appeles.add(m[1].trim());
  for (const m of texte.matchAll(/!\[[^\]\n]*\]\(<?([^)\s>]+)>?/g)) {
    try {
      appeles.add(decodeURIComponent(m[1]));
    } catch {
      appeles.add(m[1]);
    }
  }
  return noms.filter((n) => appeles.has(n));
}
