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

export interface PlafondsDeStalwart {
  eleve: number | null;
  enseignant: number | null;
}

const octets = (v: string | undefined): number | null => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

export async function lirePlafondsDeStalwart(base: Base): Promise<PlafondsDeStalwart> {
  const lignes = await base.select().from(parametres).where(inArray(parametres.cle, [CLE_PLAFOND_ELEVE, CLE_PLAFOND_ENSEIGNANT]));
  const par = new Map(lignes.map((l) => [l.cle, String(l.valeur)]));
  return { eleve: octets(par.get(CLE_PLAFOND_ELEVE)), enseignant: octets(par.get(CLE_PLAFOND_ENSEIGNANT)) };
}

/** Le plafond d'un rôle maison (`eleve`, `tutor`…) ou d'un statut (`eleve`, `enseignant`) ; nul : aucun plafond. Pur. */
export function plafondDe(roleOuStatut: string | null | undefined, p: PlafondsDeStalwart): number | null {
  if (roleOuStatut === 'eleve') return p.eleve;
  if (roleOuStatut === 'tutor' || roleOuStatut === 'enseignant') return p.enseignant;
  return null;
}
