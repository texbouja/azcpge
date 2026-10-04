/**
 * **Les règles du cahier de textes** (chantier 0.25) — pures : quelles
 * séances, qui les tient, ce qu'une entrée peut contenir, l'échéance par
 * défaut, ce que la frise compte.
 */
import type { ModeDeCahier, NotionDuCahier } from '@/db/schema';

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

/** Une notion tient en 1 000 caractères ; une séance, en 60 notions. */
export const NOTION_MAXIMALE = 1000;
export const NOTIONS_MAXIMALES = 60;

export interface EntreeLue {
  /** Le mode du *Travail* : le contenu est fait de notions. */
  mode: ModeDeCahier;
  notions: NotionDuCahier[];
  travail: string;
  travailPour: string | null;
}

export type LectureDEntree = { entree: EntreeLue } | { raison: 'mode_inconnu' | 'texte_trop_long' | 'jour_illisible' | 'notions_illisibles' };

/** Une notion telle qu'écrite ; sa référence, seulement si elle est bien formée. */
export function lireLaNotion(n: unknown): NotionDuCahier | null {
  if (!n || typeof n !== 'object') return null;
  const o = n as Record<string, unknown>;
  const texte = typeof o.texte === 'string' ? o.texte.trim() : '';
  if (!texte || texte.length > NOTION_MAXIMALE) return null;
  const notion: NotionDuCahier = { texte };
  if (typeof o.programme === 'string' && o.programme) {
    notion.programme = o.programme;
    if (Array.isArray(o.chemin)) notion.chemin = o.chemin.filter((c): c is string => typeof c === 'string').slice(0, 3);
    if (o.genre === 'titre' || o.genre === 'notion') notion.genre = o.genre;
  }
  return notion;
}

/** L'entrée telle qu'écrite : rien n'y est retouché, sinon les fins de ligne. */
export function lireLEntree(corps: Record<string, unknown>): LectureDEntree {
  const mode = corps.mode;
  if (mode !== 'markdown' && mode !== 'riche') return { raison: 'mode_inconnu' };
  const texte = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : '');
  const travail = texte(corps.travail);
  if (travail.length > LONGUEUR_MAXIMALE) return { raison: 'texte_trop_long' };
  const brutes = corps.notions ?? [];
  if (!Array.isArray(brutes) || brutes.length > NOTIONS_MAXIMALES) return { raison: 'notions_illisibles' };
  const notions = brutes.map(lireLaNotion);
  if (notions.some((n) => !n)) return { raison: 'notions_illisibles' };
  const pour = corps.travailPour;
  if (pour !== null && pour !== undefined && pour !== '' && !(typeof pour === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pour))) return { raison: 'jour_illisible' };
  return { entree: { mode, notions: notions as NotionDuCahier[], travail, travailPour: typeof pour === 'string' && pour ? pour : null } };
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
 * **Une séance dont l'entrée manque** : finie, sans entrée, et tenue depuis
 * la mise en service (0107) — avant le lancement, personne n'avait d'accès
 * pour l'écrire. Pur.
 */
export function entreeManquante(s: { fin: string; entree: unknown }, maintenant: string, miseEnService: string | null = null): boolean {
  return !s.entree && s.fin.slice(0, 16) <= maintenant && (!miseEnService || s.fin.slice(0, 10) >= miseEnService);
}

/**
 * **Ce que la frise compte** : les séances passées, et celles qui n'ont pas
 * d'entrée — le trou que le contrôle cherche. Une séance du jour compte
 * quand elle est finie.
 */
export function compteDeLaFrise(
  seances: Array<{ fin: string; entree: unknown }>,
  maintenant: string,
  miseEnService: string | null = null
): { passees: number; sansEntree: number } {
  const passees = seances.filter((s) => s.fin.slice(0, 16) <= maintenant);
  return { passees: passees.length, sansEntree: passees.filter((s) => entreeManquante(s, maintenant, miseEnService)).length };
}
