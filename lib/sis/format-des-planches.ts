/**
 * **Le format des planches d'un groupe** (0.22.10) — ce que le colleur
 * choisit avant d'imprimer : le papier, l'orientation, les planches par
 * feuille. Pur, et sans dépendance : la modale le lit aussi.
 */
export const PAPIERS = { A3: [297, 420], A4: [210, 297], A5: [148, 210] } as const;
export type Papier = keyof typeof PAPIERS;
export const PAR_FEUILLE = [1, 2, 4] as const;

export interface FormatDesPlanches {
  papier: Papier;
  paysage: boolean;
  par: (typeof PAR_FEUILLE)[number];
}

/**
 * Les dispositions que la modale propose (Sadik, 28 oct.) : portrait à une,
 * deux l'une sur l'autre, quatre ; paysage à deux côte à côte, quatre.
 */
export const DISPOSITIONS: ReadonlyArray<Pick<FormatDesPlanches, 'paysage' | 'par'>> = [
  { paysage: false, par: 1 },
  { paysage: false, par: 2 },
  { paysage: false, par: 4 },
  { paysage: true, par: 2 },
  { paysage: true, par: 4 }
];

/** Le format d'aujourd'hui depuis 0.22.4 : l'A4 couché, deux planches. */
export const FORMAT_PAR_DEFAUT: FormatDesPlanches = { papier: 'A4', paysage: true, par: 2 };

/** Les dimensions de la feuille, en mm, et sa grille : par deux, coupée sur sa longueur ; par quatre, en quatre. */
export function caseDuFormat(f: FormatDesPlanches): { feuille: [number, number]; colonnes: number; lignes: number; case: [number, number] } {
  const [petit, grand] = PAPIERS[f.papier];
  const feuille: [number, number] = f.paysage ? [grand, petit] : [petit, grand];
  const [colonnes, lignes] = f.par === 4 ? [2, 2] : f.par === 1 ? [1, 1] : f.paysage ? [2, 1] : [1, 2];
  return { feuille, colonnes, lignes, case: [feuille[0] / colonnes, feuille[1] / lignes] };
}

/** Le format demandé (`papier`, `orientation`, `par`) ; ce qui sort des listes reprend le défaut. */
export function formatDeLAdresse(p: URLSearchParams): FormatDesPlanches {
  const papier = p.get('papier') ?? '';
  const par = Number(p.get('par'));
  const orientation = p.get('orientation');
  return {
    papier: Object.hasOwn(PAPIERS, papier) ? (papier as Papier) : FORMAT_PAR_DEFAUT.papier,
    paysage: orientation === 'paysage' ? true : orientation === 'portrait' ? false : FORMAT_PAR_DEFAUT.paysage,
    par: (PAR_FEUILLE as readonly number[]).includes(par) ? (par as FormatDesPlanches['par']) : FORMAT_PAR_DEFAUT.par
  };
}

/** Le format, dans l'adresse de la route : ce que `formatDeLAdresse` relit. */
export const formatEnAdresse = (f: FormatDesPlanches) => `papier=${f.papier}&orientation=${f.paysage ? 'paysage' : 'portrait'}&par=${f.par}`;
