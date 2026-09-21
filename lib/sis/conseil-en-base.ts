/**
 * **Ce qu'un conseil doit réunir pour se tenir** (chantier 0.04, lot 7).
 *
 * **Il se prépare, et il reste vivant** (règle 16). Deux exigences qui
 * paraissent s'opposer et ne s'opposent pas :
 *
 * - **préparé à l'avance** — les bulletins se chargent d'un coup, pour
 *   qu'avancer et revenir soient instantanés devant une équipe ;
 * - **réactif** — corriger une note met à jour **tous** les bulletins
 *   concernés, parce qu'elle déplace des rangs.
 *
 * Préparer un conseil, ce n'est donc pas figer ses chiffres : c'est réunir ce
 * qui lui manque et **tout charger en une fois**. Rien de ce qui se calcule ne
 * se stocke (règle 3), et c'est cela qui rend la réactivité gratuite.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  affectations,
  appreciationsDeTrimestre,
  classes,
  conseilsCoefficients,
  conseilsEleves,
  inscriptions,
  matieres,
  periodesClasses,
  personnes,
  presences,
  seances
} from '@/db/schema';
import type { Portee } from '@/lib/sis/portee';
import type { TableauDesLiens } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille } from '@/lib/sis/moyennes';
import { moyenneGenerale, rangsDuConseil, type Poids } from '@/lib/sis/conseil';
import { pourAfficher } from '@/lib/sis/calcul';
import { etatDeLAbsence } from '@/lib/sis/absences';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/** Les six colonnes d'une matière, pour un élève (règle 11). */
export interface ColonneDeMatiere {
  matiereId: string;
  matiere: string;
  coefficient: number;
  /** La sienne. `null` : rien de noté — ce n'est pas zéro. */
  moyenne: number | null;
  /** Sa place, sur les **classes du conseil** (règle 15). */
  rang: number | null;
  /** Le repère : la moyenne du groupe dans cette matière. */
  moyenneDeClasse: number | null;
  minimale: number | null;
  maximale: number | null;
  /** Celle du professeur de la matière (règle 24). */
  appreciation: string;
}

export interface Bulletin {
  personneId: string;
  eleve: string;
  classeId: string;
  classe: string;
  matieres: ColonneDeMatiere[];
  /** `null` quand une matière de l'en-tête manque — le refus les nomme. */
  moyenneGenerale: number | null;
  manquantes: string[];
  rangGeneral: number | null;
  absences: { justifiees: number; nonJustifiees: number };
  appreciation: string;
  decision: string | null;
  classeDestinationId: string | null;
}

/** Les classes que l'événement du conseil vise — son périmètre (règle 15). */
export async function classesDuConseil(base: Base, periodeId: string) {
  return base
    .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(periodesClasses)
    .innerJoin(classes, eq(classes.id, periodesClasses.classeId))
    .where(eq(periodesClasses.periodeId, periodeId))
    .orderBy(asc(classes.nom));
}

/** La liste de l'en-tête, telle que le conseil l'a posée. */
export async function enTeteDuConseil(base: Base, conseilId: string): Promise<Poids[]> {
  return (
    await base
      .select({
        matiereId: conseilsCoefficients.matiereId,
        matiere: matieres.nom,
        coefficient: conseilsCoefficients.coefficient
      })
      .from(conseilsCoefficients)
      .innerJoin(matieres, eq(matieres.id, conseilsCoefficients.matiereId))
      .where(eq(conseilsCoefficients.conseilId, conseilId))
      .orderBy(asc(matieres.nom))
  ).map((l) => ({ ...l, coefficient: Number(l.coefficient) }));
}

/**
 * **Les charges du conseil** : qui répond de quoi, et pour combien.
 *
 * **Le professeur du conseil est celui qui a couramment la charge de la
 * classe pour sa matière** (règle 17) — celui qui l'enseigne aujourd'hui, pas
 * celui qui l'enseignait en octobre. C'est lui qui est là, et c'est lui qui
 * répond ; un départ en cours d'année ne laisse donc aucune validation en
 * suspens.
 *
 * **Seules les matières de l'en-tête pèsent** : une voix pèse le coefficient
 * de sa matière tel qu'il y apparaît (règle 18).
 */
export async function chargesDuConseil(
  base: Base,
  { annee, classeIds, enTete }: { annee: string; classeIds: string[]; enTete: Poids[] }
) {
  if (classeIds.length === 0 || enTete.length === 0) return [];

  const poids = new Map(enTete.map((p) => [p.matiereId, p.coefficient]));

  const lignes = await base
    .select({
      personneId: affectations.personneId,
      qui: personnes.nom,
      prenom: personnes.prenom,
      classeId: affectations.classeId,
      classe: classes.nom,
      matiereId: affectations.matiereId,
      matiere: matieres.nom
    })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .leftJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, annee), inArray(affectations.classeId, classeIds)));

  return lignes
    .filter((l) => l.matiereId && poids.has(l.matiereId))
    .map((l) => ({
      personneId: l.personneId,
      qui: nomAffiche(l.prenom, l.qui),
      classeId: l.classeId,
      classe: l.classe,
      matiereId: l.matiereId!,
      matiere: l.matiere ?? l.matiereId!,
      coefficient: poids.get(l.matiereId!)!
    }));
}

/**
 * **Tous les bulletins du conseil, d'un coup.**
 *
 * C'est la préparation de la règle 16 : une seule lecture pour toute la
 * sélection, de sorte qu'avancer d'un élève au suivant soit instantané devant
 * une équipe. Et rien n'est figé — le prochain appel recalcule tout.
 */
export async function bulletinsDuConseil(
  base: Base,
  {
    conseilId,
    annee,
    trimestre,
    classeIds,
    enTete,
    portee,
    tableau,
    fuseau,
    delaiHeures,
    maintenant
  }: {
    conseilId: string;
    annee: string;
    trimestre: number;
    classeIds: string[];
    enTete: Poids[];
    portee: Portee;
    tableau: TableauDesLiens;
    fuseau: string;
    delaiHeures: number;
    maintenant: Date;
  }
): Promise<Bulletin[]> {
  if (classeIds.length === 0) return [];

  const eleves = await base
    .select({
      personneId: personnes.id,
      nom: personnes.nom,
      prenom: personnes.prenom,
      classeId: inscriptions.classeId,
      classe: classes.nom
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, classeIds)))
    .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));

  if (eleves.length === 0) return [];

  /** Les grilles, d'où sortent les moyennes de matière du trimestre. */
  const grilles = await grillesDesMoyennes(base, { annee, portee, tableau });

  /** (personne, matière) → moyenne du trimestre. */
  const siennes = new Map<string, number>();

  for (const g of grilles) {
    if (!classeIds.includes(g.classeId)) continue;

    const calculees = moyennesDeLaGrille(g, (d) => Number(d.coefficient), trimestre);

    for (const [personneId, m] of calculees) {
      if (m) siennes.set(`${personneId}\u0000${g.matiereId}`, m.valeur);
    }
  }

  /**
   * **Le repère de chaque matière, sur les classes du conseil** — moyenne du
   * groupe, minimale, maximale. C'est le périmètre du conseil qui les borne,
   * comme pour le rang (règle 15).
   */
  const reperes = new Map<string, { moyenne: number; min: number; max: number }>();
  const rangsParMatiere = new Map<string, Map<string, number>>();

  for (const p of enTete) {
    const valeurs = eleves
      .map((e) => siennes.get(`${e.personneId}\u0000${p.matiereId}`))
      .filter((v): v is number => v !== undefined);

    if (valeurs.length > 0) {
      reperes.set(p.matiereId, {
        moyenne: pourAfficher(valeurs.reduce((s, v) => s + v, 0) / valeurs.length),
        min: Math.min(...valeurs),
        max: Math.max(...valeurs)
      });
    }

    rangsParMatiere.set(
      p.matiereId,
      rangsDuConseil(
        eleves.map((e) => ({
          personneId: e.personneId,
          moyenne: siennes.get(`${e.personneId}\u0000${p.matiereId}`) ?? null
        }))
      )
    );
  }

  /** Les appréciations de matière écrites par les professeurs (règle 24). */
  const commentaires = new Map(
    (
      await base
        .select({
          personneId: appreciationsDeTrimestre.personneId,
          matiereId: appreciationsDeTrimestre.matiereId,
          texte: appreciationsDeTrimestre.texte
        })
        .from(appreciationsDeTrimestre)
        .where(
          and(
            eq(appreciationsDeTrimestre.annee, annee),
            eq(appreciationsDeTrimestre.trimestre, trimestre),
            inArray(appreciationsDeTrimestre.classeId, classeIds)
          )
        )
    ).map((a) => [`${a.personneId}\u0000${a.matiereId}`, a.texte])
  );

  /**
   * **Les absences, justifiées et non justifiées distinguées** (règle 11).
   * Le troisième état — « non justifiée » — n'est écrit nulle part : c'est un
   * verdict rendu au passage du délai.
   */
  const lesAbsences = await base
    .select({ personneId: presences.personneId, etat: presences.etat, fin: seances.fin })
    .from(presences)
    .innerJoin(seances, eq(seances.id, presences.seanceId))
    .where(
      and(
        eq(presences.presence, 'absent'),
        eq(seances.annee, annee),
        inArray(seances.classeId, classeIds)
      )
    );

  const comptes = new Map<string, { justifiees: number; nonJustifiees: number }>();

  for (const a of lesAbsences) {
    const compte = comptes.get(a.personneId) ?? { justifiees: 0, nonJustifiees: 0 };
    const verdict = etatDeLAbsence({ etat: a.etat, finDeSeance: a.fin }, fuseau, delaiHeures, maintenant);

    if (verdict === 'justifiee') compte.justifiees += 1;
    else if (verdict === 'non_justifiee') compte.nonJustifiees += 1;

    comptes.set(a.personneId, compte);
  }

  /** Ce que le conseil a déjà écrit sur chacun. */
  const decides = new Map(
    (
      await base
        .select({
          personneId: conseilsEleves.personneId,
          appreciation: conseilsEleves.appreciation,
          decision: conseilsEleves.decision,
          classeDestinationId: conseilsEleves.classeDestinationId
        })
        .from(conseilsEleves)
        .where(eq(conseilsEleves.conseilId, conseilId))
    ).map((d) => [d.personneId, d])
  );

  const provisoires = eleves.map((e) => {
    const colonnes: ColonneDeMatiere[] = enTete.map((p) => {
      const repere = reperes.get(p.matiereId);

      return {
        matiereId: p.matiereId,
        matiere: p.matiere,
        coefficient: p.coefficient,
        moyenne: siennes.get(`${e.personneId}\u0000${p.matiereId}`) ?? null,
        rang: rangsParMatiere.get(p.matiereId)?.get(e.personneId) ?? null,
        moyenneDeClasse: repere?.moyenne ?? null,
        minimale: repere ? pourAfficher(repere.min) : null,
        maximale: repere ? pourAfficher(repere.max) : null,
        appreciation: commentaires.get(`${e.personneId}\u0000${p.matiereId}`) ?? ''
      };
    });

    const verdict = moyenneGenerale(
      enTete,
      colonnes.map((c) => ({ matiereId: c.matiereId, moyenne: c.moyenne }))
    );

    const ecrit = decides.get(e.personneId);

    return {
      personneId: e.personneId,
      eleve: nomAffiche(e.prenom, e.nom),
      classeId: e.classeId,
      classe: e.classe,
      matieres: colonnes,
      moyenneGenerale: verdict.ok ? pourAfficher(verdict.moyenne) : null,
      manquantes: verdict.ok ? [] : verdict.manquantes.map((m) => m.matiere),
      absences: comptes.get(e.personneId) ?? { justifiees: 0, nonJustifiees: 0 },
      appreciation: ecrit?.appreciation ?? '',
      decision: ecrit?.decision ?? null,
      classeDestinationId: ecrit?.classeDestinationId ?? null
    };
  });

  /** Le rang général, sur les classes du conseil et sur elles seules. */
  const places = rangsDuConseil(
    provisoires.map((b) => ({ personneId: b.personneId, moyenne: b.moyenneGenerale }))
  );

  return provisoires.map((b) => ({ ...b, rangGeneral: places.get(b.personneId) ?? null }));
}
