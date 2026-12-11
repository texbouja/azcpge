/**
 * **Ce que l'écran des appréciations montre** — la grille d'un devoir, ou les
 * cartes d'un trimestre —, lu une fois pour l'écran et pour son export.
 * `null` : le devoir n'existe pas pour cette personne (la route répond 404).
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import {
  affectations,
  appreciationsDeDevoir,
  appreciationsDeTrimestre,
  classes,
  devoirs,
  inscriptions,
  matieres,
  notes,
  periodes,
  personnes,
  trimestres
} from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import { etendueSurLaClasse, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille } from '@/lib/sis/moyennes';
import { nombreOuRien, notesSur20, pourAfficher, rangs, rangsDeLEpreuve, type Copie } from '@/lib/sis/calcul';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { nomAffiche } from '@/lib/sis/noms';

export /** Les couples (classe, matière) que cette personne **enseigne** cette année. */
async function sesCharges(base: ReturnType<typeof baseSis>, personneId: string | null, annee: string) {
  if (!personneId) return [];

  return base
    .selectDistinct({ classeId: affectations.classeId, matiereId: affectations.matiereId })
    .from(affectations)
    .where(and(eq(affectations.personneId, personneId), eq(affectations.annee, annee)));
}

export async function lireLesAppreciations(garde: Garde, devoirDemande: string) {
  const base = baseSis();
  const configuration = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

  const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
  const tableau = await liensDeLEcran(base, 'appreciations');

  /**
   * **La grille se lit avec les droits des notes, pas ceux de cet écran.**
   *
   * Ce qu'elle montre — les copies, les moyennes, les rangs — *est* de la
   * note : `grillesDesMoyennes` consulte `notes/consulter`, et lui passer
   * le tableau des appréciations ne trouverait aucune ligne. La page
   * rendait alors zéro carte à un professeur qui a pourtant ses classes.
   */
  const tableauDesNotes = await liensDeLEcran(base, 'notes');

  /**
   * **Ce qu'il peut écrire, et ce qu'il peut seulement lire.** Deux portées
   * distinctes : l'écriture suit les affectations — sa matière, ses classes
   * —, la lecture suit le tableau des liens.
   */
  const charges = portee.toutes ? null : await sesCharges(base, portee.personneId, annee);
  const ecrit = garde.peut('appreciations', 'ecrire');

  const peutEcrire = (classeId: string, matiereId: string) =>
    ecrit && (portee.toutes || !!charges?.some((c) => c.classeId === classeId && c.matiereId === matiereId));

  // ----- la grille d'un devoir --------------------------------------------
  if (devoirDemande) {
    const [epreuve] = await base
      .select({
        id: devoirs.id,
        periodeId: devoirs.periodeId,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        annee: periodes.annee,
        matiereId: periodes.matiereId,
        matiere: matieres.nom,
        noteMin20: devoirs.noteMin20,
        bareme: devoirs.bareme,
        noteMax20: devoirs.noteMax20
      })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
      .where(eq(devoirs.id, devoirDemande))
      .limit(1);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!epreuve) return null;

    const lesNotes = await base
      .select({ personneId: notes.personneId, valeur: notes.valeur, absent: notes.absent, sur20Fixee: notes.sur20Fixee })
      .from(notes)
      .where(eq(notes.devoirId, epreuve.id));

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
      .where(
        and(
          eq(inscriptions.annee, epreuve.annee),
          inArray(
            inscriptions.personneId,
            lesNotes.length ? lesNotes.map((n) => n.personneId) : ['—']
          )
        )
      )
      .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));

    /** Hors portée, le devoir n'existe pas : on ne dit pas qu'il est refusé. */
    const lisibles = eleves.filter(
      (e) =>
        portee.toutes ||
        etendueSurLaClasse(tableau, portee, e.classeId, 'appreciations', 'consulter') === 'classe'
    );

    if (lisibles.length === 0) return null;

    const copies: Copie[] = lesNotes.map((n) => ({
      personneId: n.personneId,
      valeur: n.valeur === null ? null : Number(n.valeur),
      absent: n.absent,
      sur20Fixee: n.sur20Fixee === null ? null : Number(n.sur20Fixee)
    }));

    // L'échelle commune (0.13.6) : la fourchette entière, sinon le barème.
    const calcul = notesSur20(copies, { bareme: nombreOuRien(epreuve.bareme), min: nombreOuRien(epreuve.noteMin20), max: nombreOuRien(epreuve.noteMax20) });
    /** **Le rang porte sur l'épreuve entière** (règle 4), pas sur la classe — et sur la note sur 20, quand une est fixée (0.13.7). */
    const places = rangsDeLEpreuve(copies, calcul);

    const ecrites = new Map(
      (
        await base
          .select({ personneId: appreciationsDeDevoir.personneId, texte: appreciationsDeDevoir.texte })
          .from(appreciationsDeDevoir)
          .where(eq(appreciationsDeDevoir.devoirId, epreuve.id))
      ).map((a) => [a.personneId, a.texte])
    );

    return {
      annee,
      forme: 'devoir' as const,
      devoir: {
        id: epreuve.id,
        libelle: epreuve.libelle,
        jour: epreuve.jour,
        matiere: epreuve.matiere,
        matiereId: epreuve.matiereId
      },
      lignes: lisibles.map((e) => {
        const n = lesNotes.find((x) => x.personneId === e.personneId);

        return {
          personneId: e.personneId,
          eleve: nomAffiche(e.prenom, e.nom),
          classe: e.classe,
          classeId: e.classeId,
          // Une note décidée (0.13.8) : l'absent a sa note.
          absent: (n?.absent ?? false) && n?.sur20Fixee == null,
          valeur: n?.valeur ?? null,
          sur20:
            calcul?.ok && calcul.notes.has(e.personneId)
              ? pourAfficher(calcul.notes.get(e.personneId)!)
              : null,
          rang: places.get(e.personneId) ?? null,
          texte: ecrites.get(e.personneId) ?? '',
          peutEcrire: !!epreuve.matiereId && peutEcrire(e.classeId, epreuve.matiereId)
        };
      })
    };
  }

  // ----- les cartes d'un trimestre ----------------------------------------
  const grilles = await grillesDesMoyennes(base, { annee, portee, tableau: tableauDesNotes });

  const bornes = await base
    .select({ rang: trimestres.rang })
    .from(trimestres)
    .where(eq(trimestres.annee, annee))
    .orderBy(asc(trimestres.rang));

  const ecrites = grilles.length
    ? await base
        .select({
          trimestre: appreciationsDeTrimestre.trimestre,
          classeId: appreciationsDeTrimestre.classeId,
          matiereId: appreciationsDeTrimestre.matiereId,
          personneId: appreciationsDeTrimestre.personneId,
          texte: appreciationsDeTrimestre.texte
        })
        .from(appreciationsDeTrimestre)
        .where(
          and(
            eq(appreciationsDeTrimestre.annee, annee),
            inArray(
              appreciationsDeTrimestre.classeId,
              grilles.map((g) => g.classeId)
            )
          )
        )
    : [];

  /**
   * **Une carte par élève, et elle porte ce qui fonde l'appréciation** :
   * l'historique de ses DS, sa moyenne, son rang. Le champ se pose à côté
   * de chiffres qu'on ne peut pas toucher — c'est la position de la
   * règle 24.
   */
  const cartes = grilles.map((g) => {
    const parTrimestre = [...new Set(g.devoirs.map((d) => d.trimestre))].filter(
      (r): r is number => r !== null
    );

    return {
      classeId: g.classeId,
      classe: g.classe,
      matiereId: g.matiereId,
      matiere: g.matiere,
      trimestres: parTrimestre.sort(),
      peutEcrire: peutEcrire(g.classeId, g.matiereId),
      devoirs: g.devoirs.map((d) => ({
        id: d.id,
        libelle: d.libelle,
        jour: d.jour,
        trimestre: d.trimestre,
        source: d.source ?? null
      })),
      eleves: g.eleves.map((e) => ({
        personneId: e.personneId,
        eleve: e.eleve,
        notes: e.notes,
        absents: e.absents ?? [],
        /** Par trimestre : la moyenne et le rang que la carte montre. */
        parTrimestre: Object.fromEntries(
          bornes.map(({ rang }) => {
            const duTrimestre = moyennesDeLaGrille(g, (d) => Number(d.coefficient), rang);
            const m = duTrimestre.get(e.personneId) ?? null;

            /** Le rang se compte dans la classe, sur ce que la grille montre. */
            const classement = rangs(
              g.eleves.map((x) => {
                const sienne = duTrimestre.get(x.personneId);
                return { personneId: x.personneId, valeur: sienne?.valeur ?? null, absent: false };
              })
            );

            return [
              rang,
              { moyenne: m?.valeur ?? null, devoirs: m?.devoirs ?? 0, rang: classement.get(e.personneId) ?? null }
            ];
          })
        ),
        textes: Object.fromEntries(
          ecrites
            .filter(
              (a) =>
                a.classeId === g.classeId &&
                a.matiereId === g.matiereId &&
                a.personneId === e.personneId
            )
            .map((a) => [a.trimestre, a.texte])
        )
      }))
    };
  });

  return {
    annee,
    forme: 'trimestre' as const,
    trimestres: bornes.map((b) => b.rang),
    cartes,
    /** Les épreuves qu'on peut ouvrir en grille, pour l'autre appréciation. */
    devoirs: grilles.flatMap((g) =>
      g.devoirs.map((d) => ({
        id: d.id,
        libelle: d.libelle,
        jour: d.jour,
        trimestre: d.trimestre,
        classe: g.classe,
        matiere: g.matiere
      }))
    )
  };
}

export type Appreciations = NonNullable<Awaited<ReturnType<typeof lireLesAppreciations>>>;
