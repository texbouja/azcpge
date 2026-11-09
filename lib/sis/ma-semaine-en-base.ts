/**
 * **Ma semaine, en base** (chantier 0.22, lot 3.1) — les séances et les
 * événements de l'Agenda qui concernent directement une personne, une
 * semaine. Voir `lib/sis/ma-semaine.ts` pour la composition.
 */
import { and, eq, gte, inArray, isNotNull, lte } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, cohortes, collesRattrapages, matieres, periodes, periodesClasses, periodesCohortes, periodesEleves, personnes } from '@/db/schema';
import { anneeScolaire } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { seancesDuProfesseur } from '@/lib/sis/seances-des-cibles';
import { composerLaSemaine, type EvenementDuProf, type JourDeLaSemaine } from '@/lib/sis/ma-semaine';
import { NATURE_DU_RATTRAPAGE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;

/** `null` : la personne n'a pas de fiche, elle n'assure rien. */
export async function semaineDe(base: Base, adresse: string, lundi: string): Promise<JourDeLaSemaine[] | null> {
  const dimanche = jourDecale(lundi, 6);
  const annee = anneeScolaire(lundi);

  const [moi] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
  if (!moi) return null;

  // Ses séances : une seule définition, celle des calendriers (0.03.8).
  const lesSeances = (await seancesDuProfesseur(base, moi.id, lundi, dimanche, annee)).map((s) => ({
    type: s.type,
    debut: s.debut,
    fin: s.fin,
    matiere: s.matiereCourte,
    classe: s.classe,
    groupe: s.groupe,
    salle: s.salle,
    periodeId: s.periodeId,
    libellePeriode: s.libellePeriode,
    remplacantId: s.remplacantId
  }));

  // Ses (classe, matière) de l’année : ce qui fait qu’un DS le concerne.
  const sesAffectations = await base
    .select({
      classeId: affectations.classeId,
      matiereId: affectations.matiereId
    })
    .from(affectations)
    .where(and(eq(affectations.personneId, moi.id), eq(affectations.annee, annee), isNotNull(affectations.matiereId)));
  const paires = new Set(sesAffectations.map((a) => `${a.classeId}|${a.matiereId}`));

  const candidats = await base
    .select({
      id: periodes.id,
      type: periodes.type,
      libelle: periodes.libelle,
      debutLe: periodes.debutLe,
      finLe: periodes.finLe,
      heureDebut: periodes.heureDebut,
      heureFin: periodes.heureFin,
      matiereId: periodes.matiereId,
      matiere: matieres.nomCourt,
      colleurId: collesRattrapages.colleurId,
      publieLe: collesRattrapages.publieLe,
      salle: collesRattrapages.salle
    })
    .from(periodes)
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    .leftJoin(collesRattrapages, eq(collesRattrapages.periodeId, periodes.id))
    .where(
      and(
        eq(periodes.annee, annee),
        lte(periodes.debutLe, dimanche),
        gte(periodes.finLe, lundi),
        inArray(periodes.type, ['devoir', NATURE_DU_RATTRAPAGE])
      )
    );

  const ids = candidats.map((c) => c.id);
  const [liens, groupes, nommes] = ids.length
    ? await Promise.all([
        base
          .select({
            periodeId: periodesClasses.periodeId,
            classeId: periodesClasses.classeId,
            nom: classes.nom
          })
          .from(periodesClasses)
          .innerJoin(classes, eq(classes.id, periodesClasses.classeId))
          .where(inArray(periodesClasses.periodeId, ids)),
        base
          .select({ periodeId: periodesCohortes.periodeId, groupe: cohortes.nom })
          .from(periodesCohortes)
          .innerJoin(cohortes, eq(cohortes.id, periodesCohortes.cohorteId))
          .where(inArray(periodesCohortes.periodeId, ids)),
        // Les élèves nommés d'un rattrapage (0.22.16).
        base
          .select({ periodeId: periodesEleves.periodeId, nom: personnes.nom, prenom: personnes.prenom })
          .from(periodesEleves)
          .innerJoin(personnes, eq(personnes.id, periodesEleves.personneId))
          .where(inArray(periodesEleves.periodeId, ids))
      ])
    : [[], [], []];

  const evenements: EvenementDuProf[] = candidats
    .filter((c) => {
      const cl = liens.filter((l) => l.periodeId === c.id).map((l) => l.classeId);
      if (c.type === 'devoir') return !!c.matiereId && cl.some((id) => paires.has(`${id}|${c.matiereId}`));
      return c.colleurId === moi.id && !!c.publieLe;
    })
    .map((c) => ({
      id: c.id,
      type: c.type,
      libelle: c.libelle,
      debutLe: c.debutLe,
      finLe: c.finLe,
      heureDebut: c.heureDebut,
      heureFin: c.heureFin,
      matiere: c.matiere,
      classes: liens
        .filter((l) => l.periodeId === c.id)
        .map((l) => l.nom)
        .sort(),
      groupes: groupes
        .filter((g) => g.periodeId === c.id)
        .map((g) => g.groupe)
        .sort(),
      nommes: nommes
        .filter((n) => n.periodeId === c.id)
        .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
        .map((n) => `${n.prenom} ${n.nom}`),
      salle: c.salle
    }));

  return composerLaSemaine(
    lundi,
    lesSeances.map((s) => ({ ...s, remplace: s.remplacantId === moi.id })),
    evenements
  );
}
