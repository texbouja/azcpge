/**
 * **Les groupes de colle, en cohortes** (chantier 0.14, lot 2) — la forme
 * « colle » de `groupes-de-serie.ts`, sous les noms que ses appelants
 * connaissent.
 */
import type { baseSis } from '@/db/client';
import {
  cohortesParNomDe,
  groupeDeLInscription,
  groupesPortesDe,
  membresDe,
  poserLeGroupe,
  serieDe
} from '@/lib/sis/groupes-de-serie';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

export const NATURE_COLLE = 'colle';

export const groupeDeColleDeLInscription = () => groupeDeLInscription('colle');
export const groupesPortes = (base: Lecteur, classeId: string, annee: string) => groupesPortesDe(base, 'colle', classeId, annee);
export const membresDesGroupes = (base: Lecteur, classeId: string, annee: string, groupes: string[]) =>
  membresDe(base, 'colle', classeId, annee, groupes);
export const serieDeColle = (base: Lecteur, classeId: string, annee: string) => serieDe(base, 'colle', classeId, annee);
export const cohortesParNom = (base: Lecteur, classeId: string, annee: string) => cohortesParNomDe(base, 'colle', classeId, annee);
export const poserLeGroupeDeColle = (tx: Tx, a: { personneId: string; classeId: string; annee: string; groupe: string | null; par: string }) =>
  poserLeGroupe(tx, 'colle', a);
