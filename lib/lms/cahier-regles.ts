/**
 * **Les règles du cahier de textes** (chantier 0.25) — pures : quelles
 * séances, qui les tient, ce qu'une entrée peut contenir, l'échéance par
 * défaut, ce que la frise compte.
 */
import type { ModeDeCahier } from '@/db/schema';

/** Cours et TP, rien d'autre (Sadik, 1ᵉʳ oct.). */
export const TYPES_DU_CAHIER = ['cours', 'tp'] as const;
export const estDuCahier = (type: string) => (TYPES_DU_CAHIER as readonly string[]).includes(type);

/** Un texte d'entrée tient en 20 000 caractères — le JSON de l'éditeur compris. */
export const LONGUEUR_MAXIMALE = 20_000;

/**
 * **À qui est le cahier** : au professeur du cours, celui de l'affectation.
 * « Chaque prof a son propre flux, comme pour le reste de la plateforme. Pas
 * de mesure particulière en cas de remplacement » (Sadik, 1ᵉʳ oct.) : un
 * remplacement ne fait pas passer le cahier au remplaçant.
 */
export const tenantDeLaSeance = (s: { titulaireId: string | null }) => s.titulaireId;

export interface EntreeLue {
  mode: ModeDeCahier;
  contenu: string;
  travail: string;
  travailPour: string | null;
}

export type LectureDEntree = { entree: EntreeLue } | { raison: 'mode_inconnu' | 'texte_trop_long' | 'jour_illisible' };

/** L'entrée telle qu'écrite : rien n'y est retouché, sinon les fins de ligne. */
export function lireLEntree(corps: Record<string, unknown>): LectureDEntree {
  const mode = corps.mode;
  if (mode !== 'markdown' && mode !== 'riche') return { raison: 'mode_inconnu' };
  const texte = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : '');
  const contenu = texte(corps.contenu);
  const travail = texte(corps.travail);
  if (contenu.length > LONGUEUR_MAXIMALE || travail.length > LONGUEUR_MAXIMALE) return { raison: 'texte_trop_long' };
  const pour = corps.travailPour;
  if (pour !== null && pour !== undefined && pour !== '' && !(typeof pour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pour))) return { raison: 'jour_illisible' };
  return { entree: { mode, contenu, travail, travailPour: typeof pour === 'string' && pour ? pour : null } };
}

/**
 * **L'échéance par défaut** : le jour de la prochaine séance du même cours —
 * du même groupe, pour un TP. Nulle s'il n'y en a plus.
 */
export function echeanceParDefaut(
  seances: Array<{ id: string; debut: string; cohorteId: string | null }>,
  seance: { id: string; debut: string; cohorteId: string | null }
): string | null {
  const suivante = seances
    .filter((s) => s.debut > seance.debut && s.cohorteId === seance.cohorteId && s.debut.slice(0, 10) > seance.debut.slice(0, 10))
    .sort((a, b) => a.debut.localeCompare(b.debut))[0];
  return suivante ? suivante.debut.slice(0, 10) : null;
}

/**
 * **Ce que la frise compte** : les séances passées, et celles qui n'ont pas
 * d'entrée — le trou que le contrôle cherche. Une séance du jour compte
 * quand elle est finie.
 */
export function compteDeLaFrise(seances: Array<{ fin: string; entree: unknown }>, maintenant: string): { passees: number; sansEntree: number } {
  const passees = seances.filter((s) => s.fin.slice(0, 16) <= maintenant);
  return { passees: passees.length, sansEntree: passees.filter((s) => !s.entree).length };
}
