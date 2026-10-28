import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { tipeSujets } from '@/db/schema';
import type { NextRequest } from 'next/server';
import { exigerEcran, type Garde, type Verdict } from '@/lib/sis/garde';
import type { AccesEcran } from '@/lib/sis/rbac';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { tientLeTemps } from '@/lib/sis/portee';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { estEleveDuTipe, type Regard } from '@/lib/sis/tipe-suivi';

type Base = ReturnType<typeof baseSis>;

export const ECRAN_DU_SUIVI = 'tipe_suivi';
/** *Mon TIPE* (0.90.3) : l'écran de l'élève, qui partage les routes du suivi. */
export const ECRAN_DE_L_ELEVE = 'mon_tipe';

/** Le suivi TIPE s'ouvre par l'un ou l'autre écran : *Suivi des élèves*, ou *Mon TIPE*. */
export async function exigerLeTipe(request: NextRequest, action: string, minimum: AccesEcran = 'lecture'): Promise<Verdict> {
  const suivi = await exigerEcran(request, ECRAN_DU_SUIVI, action, minimum);
  return suivi.ok ? suivi : exigerEcran(request, ECRAN_DE_L_ELEVE, action, minimum);
}

/** L'élève écrit sa carte : titre, pièces, demande. */
export const ecritSaCarte = (garde: Garde) => garde.peut(ECRAN_DE_L_ELEVE, 'ecrire') || garde.peut(ECRAN_DU_SUIVI, 'ecrire');

export interface RegardDuCompte {
  annee: string;
  moi: string | null;
  regard: Regard | null;
  vue: 'direction' | 'encadrant' | 'eleve' | null;
  /** Trancher toute demande : la direction. */
  tranche: boolean;
  /** Répondre aux demandes qui lui sont faites : le professeur (0.90.2). */
  repond: boolean;
}

/**
 * **Ce que ce compte regarde au suivi TIPE** (0.90) : la direction et la
 * scolarité, tout ; un encadrant, ses élèves ; un élève, sa carte. Un
 * professeur qui n'encadre personne n'y voit rien.
 */
export async function regardDuCompte(base: Base, garde: Garde): Promise<RegardDuCompte> {
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const moi = await personneParAdresse(base, garde.adresse);
  const tranche = garde.peut(ECRAN_DU_SUIVI, 'trancher');
  const repond = garde.peut(ECRAN_DU_SUIVI, 'repondre');
  if (tranche || tientLeTemps(garde)) return { annee, moi, regard: { tout: true }, vue: 'direction', tranche, repond };
  if (!moi) return { annee, moi, regard: null, vue: null, tranche, repond };
  if (garde.session.roles.includes('eleve')) {
    return (await estEleveDuTipe(base, annee, moi))
      ? { annee, moi, regard: { eleve: moi }, vue: 'eleve', tranche, repond: false }
      : { annee, moi, regard: null, vue: null, tranche, repond: false };
  }
  return { annee, moi, regard: { encadrant: moi }, vue: 'encadrant', tranche, repond };
}

/** Ce compte peut-il lire la carte de cet élève ? */
export async function litLaCarte(base: Base, r: RegardDuCompte, eleveId: string): Promise<boolean> {
  if (!r.regard) return false;
  if ('tout' in r.regard) return true;
  if ('eleve' in r.regard) return r.regard.eleve === eleveId;
  const [s] = await base
    .select({ e: tipeSujets.eleveId })
    .from(tipeSujets)
    .where(and(eq(tipeSujets.annee, r.annee), eq(tipeSujets.eleveId, eleveId), eq(tipeSujets.encadrantId, r.regard.encadrant)))
    .limit(1);
  return !!s;
}
