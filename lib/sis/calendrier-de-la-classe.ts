import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { classes, cohortes, matieres, periodes, periodesClasses, personnes, seances } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { bornesDeLAnnee, evenementsDEcheance } from '@/lib/sis/calendrier';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { pousserLeCalendrier, type ResultatPoussee } from '@/lib/sis/poussee-calendrier';

type Base = ReturnType<typeof baseSis>;

export type PousseeDeLaClasse =
  | { ok: true; classe: string; resultat: ResultatPoussee }
  | { ok: false; error: 'classe_inconnue' | 'groupe_absent' };

/**
 * **L'année d'une classe, vers le calendrier de son groupe** — ses séances
 * sans groupe (la base, 0.03.8), et les échéances TIPE qui la visent (0.90).
 * Au nom de qui agit (`poussee-calendrier.ts`).
 */
export async function pousserLaClasse(creds: StalwartCredentials, base: Base, classeId: string): Promise<PousseeDeLaClasse> {
  const [classe] = await base
    .select({ nom: classes.nom, annee: classes.annee, groupe: classes.adresseGroupe })
    .from(classes)
    .where(eq(classes.id, classeId))
    .limit(1);
  if (!classe) return { ok: false, error: 'classe_inconnue' };
  // Sans adresse de groupe, il n'y a pas de calendrier où écrire.
  if (!classe.groupe) return { ok: false, error: 'groupe_absent' };

  const { du, au } = bornesDeLAnnee(classe.annee);
  const colleur = alias(personnes, 'colleur');
  const groupeDeLaSeance = alias(cohortes, 'groupe_de_la_seance');

  const lignes = await base
    .select({
      id: seances.id,
      type: seances.type,
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      // Le groupe de la séance — TP, colle, simulation : sa cohorte (0.14).
      groupe: groupeDeLaSeance.nom,
      matiere: matieres.nom,
      libellePeriode: periodes.libelle,
      colleur: colleur.nom
    })
    .from(seances)
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(periodes, eq(periodes.id, seances.periodeId))
    .leftJoin(colleur, eq(colleur.id, seances.colleurId))
    .leftJoin(groupeDeLaSeance, eq(groupeDeLaSeance.id, seances.cohorteId))
    // La base (0.03.8) : ce qui vaut pour toute la classe. Ce qui n'est qu'à un groupe — ses
    // colles, ses TP, la simulation d'un élève — vit dans son correctif, chez diffuseur@.
    .where(and(eq(seances.classeId, classeId), isNull(seances.cohorteId), gte(seances.debut, `${du} 00:00:00`), lte(seances.debut, `${au} 23:59:59`)))
    .orderBy(asc(seances.debut));

  const echeances = await base
    .select({
      id: periodes.id,
      libelle: periodes.libelle,
      sorte: periodes.sorte,
      debutLe: periodes.debutLe,
      finLe: periodes.finLe,
      heureDebut: periodes.heureDebut,
      heureFin: periodes.heureFin,
      description: periodes.description
    })
    .from(periodes)
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .where(and(eq(periodesClasses.classeId, classeId), eq(periodes.type, NATURE_DU_TIPE), eq(periodes.annee, classe.annee)));

  const resultat = await pousserLeCalendrier(creds, {
    groupe: classe.groupe,
    seances: [...lignes, ...echeances.flatMap(evenementsDEcheance)],
    du,
    au
  });
  return { ok: true, classe: classe.nom, resultat };
}
