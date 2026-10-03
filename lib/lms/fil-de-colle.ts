import { and, eq, inArray } from 'drizzle-orm';
import { cohortesMembres, matieres, personnes, seances } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';

/**
 * **Le fil d'une colle** (chantier 0.22.2, lot 5) — entre un élève et son
 * colleur, sous la colle : demander son rapport, chercher un conseil. Le
 * chemin des réclamations (0.23) — un fil par élève et par colle —, adressé
 * au colleur, jamais à la scolarité.
 *
 * L'élève y lit le sien ; le colleur, celui de chaque élève de sa colle. Pour
 * tout autre, la colle n'a pas de fil.
 */
const NATURES = ['colle', 'simulation'];

export interface PlaceDansLeFil {
  seanceId: string;
  eleveId: string;
  /** Qui lit : l'élève lui-même, ou le colleur de la colle. */
  qui: 'eleve' | 'colleur';
  /** L'adresse de l'autre, que l'avis vise. */
  autre: string | null;
  libelle: string;
}

export async function placeDansLeFil(acteur: Acteur, seanceId: string, eleveDemande: string | null): Promise<PlaceDansLeFil | null> {
  const [s] = await acteur.base
    .select({ id: seances.id, type: seances.type, colleurId: seances.colleurId, cohorteId: seances.cohorteId, debut: seances.debut, matiere: matieres.nom })
    .from(seances)
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .where(eq(seances.id, seanceId))
    .limit(1);
  if (!s || !NATURES.includes(s.type) || !s.cohorteId) return null;
  const moi = await personneParAdresse(acteur.base, acteur.adresse);
  if (!moi) return null;
  const membre = async (personneId: string) =>
    (await acteur.base.select({ id: cohortesMembres.personneId }).from(cohortesMembres).where(and(eq(cohortesMembres.cohorteId, s.cohorteId as string), eq(cohortesMembres.personneId, personneId))).limit(1)).length > 0;
  const libelle = ['Colle', s.matiere, `${s.debut.slice(8, 10)}/${s.debut.slice(5, 7)}`].filter(Boolean).join(' · ');
  const adresse = async (personneId: string | null) =>
    personneId ? ((await acteur.base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, [personneId])).limit(1))[0]?.email ?? null) : null;

  if (s.colleurId === moi) {
    if (!eleveDemande || !(await membre(eleveDemande))) return null;
    return { seanceId, eleveId: eleveDemande, qui: 'colleur', autre: await adresse(eleveDemande), libelle };
  }
  if (await membre(moi)) return { seanceId, eleveId: moi, qui: 'eleve', autre: await adresse(s.colleurId), libelle };
  return null;
}
