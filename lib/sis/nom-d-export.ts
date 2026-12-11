/**
 * **Le nom du fichier exporté** (chantier 0.04.11, Sadik, 17 nov. 2026) —
 * `<type>_<classe>_<matière>_<trimestre>_<année>.xlsx`, par exemple
 * `ecrit_mpetoile_mathematiques_t1_2026.xlsx`. Une partie tombe quand
 * l'export en couvre plusieurs (classes, matières, trimestres) ou aucune.
 * Pur : la route le calcule de ce qu'elle exporte vraiment.
 */
export type TypeDExport = 'ecrit' | 'colles' | 'appreciations';

/** Minuscules, sans accents ; « * » se dit « etoile » (MP* → mpetoile). */
export function segment(texte: string): string {
  return texte
    .replace(/\*/g, 'etoile')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function nomDuFichierExporte({
  type,
  classes,
  matieres,
  trimestres,
  annee
}: {
  type: TypeDExport;
  classes: string[];
  matieres: string[];
  /** Les trimestres couverts ; vide ou plusieurs : l'année. */
  trimestres: number[];
  /** L'année scolaire, `2026-2027` : son premier millésime nomme le fichier. */
  annee: string;
}): string {
  const un = (l: string[]) => {
    const distincts = [...new Set(l)];
    return distincts.length === 1 ? segment(distincts[0]) : null;
  };
  const trimestre = new Set(trimestres).size === 1 ? `t${trimestres[0]}` : null;
  const parties = [type, un(classes), un(matieres), trimestre, annee.slice(0, 4)].filter((x): x is string => !!x);
  return `${parties.join('_')}.xlsx`;
}
