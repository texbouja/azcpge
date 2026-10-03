import { inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les plafonds de Stalwart** (chantier 0.10.4, lot 1) — le garde-fou contre
 * le disque plein, courrier compris, par compte : un pour les élèves, un pour
 * les enseignants (professeurs et colleurs). Le staff n'en a pas.
 *
 * Ils vivent dans la configuration du centre, posés par migration (0102) ;
 * **rien ne se remplace par une valeur du code** : un plafond absent n'est
 * pas posé, il n'est pas deviné.
 */
export const CLE_PLAFOND_ELEVE = 'plafond_stalwart_eleve_octets';
export const CLE_PLAFOND_ENSEIGNANT = 'plafond_stalwart_enseignant_octets';

/**
 * **Le quota du socle** (lot 2) — ce qu'une personne dépose par l'application,
 * hors courrier : *Files* et pièces du LMS. Même forme, mêmes statuts.
 */
export const CLE_QUOTA_ELEVE = 'quota_eleve_octets';
export const CLE_QUOTA_ENSEIGNANT = 'quota_enseignant_octets';

/** Une valeur par statut ; nul : aucune. */
export interface ParStatut {
  eleve: number | null;
  enseignant: number | null;
}
export type PlafondsDeStalwart = ParStatut;

const octets = (v: string | undefined): number | null => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

async function lireParStatut(base: Base, cleEleve: string, cleEnseignant: string): Promise<ParStatut> {
  const lignes = await base.select().from(parametres).where(inArray(parametres.cle, [cleEleve, cleEnseignant]));
  const par = new Map(lignes.map((l) => [l.cle, String(l.valeur)]));
  return { eleve: octets(par.get(cleEleve)), enseignant: octets(par.get(cleEnseignant)) };
}

export const lirePlafondsDeStalwart = (base: Base) => lireParStatut(base, CLE_PLAFOND_ELEVE, CLE_PLAFOND_ENSEIGNANT);
export const lireQuotasDuSocle = (base: Base) => lireParStatut(base, CLE_QUOTA_ELEVE, CLE_QUOTA_ENSEIGNANT);

/** Le plafond d'un rôle maison (`eleve`, `tutor`…) ou d'un statut (`eleve`, `enseignant`) ; nul : aucun plafond. Pur. */
export function plafondDe(roleOuStatut: string | null | undefined, p: ParStatut): number | null {
  if (roleOuStatut === 'eleve') return p.eleve;
  if (roleOuStatut === 'tutor' || roleOuStatut === 'enseignant') return p.enseignant;
  return null;
}
