/**
 * **Les appréciations — la plume du professeur** (chantier 0.04, lot 5,
 * règle 24).
 *
 * Exact pendant de la règle 1 : il perd la plume sur les notes, il la garde
 * sur le commentaire. Les deux s'écrivent dans la même position — un champ
 * modifiable posé à côté de chiffres qui ne le sont pas.
 *
 * **Deux appréciations, deux formes.**
 *
 * | | ce qu'on regarde | comment ça se montre |
 * | --- | --- | --- |
 * | de trimestre | tous les DS de la matière, la moyenne, le rang | une **carte** par élève |
 * | de devoir | la note et le rang dans cette épreuve | une **grille** |
 *
 * **Le professeur n'écrit que dans sa matière.** La règle 29 lui ouvre les
 * moyennes de toutes les matières de ses classes — il fait équipe —, mais
 * commenter à la place d'un collègue n'est pas faire équipe. L'écriture se
 * borne à ses affectations ; la lecture suit la portée de l'écran.
 */
import { NextRequest, NextResponse } from 'next/server';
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
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLaClasse, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille } from '@/lib/sis/moyennes';
import { nombreOuRien, notesSur20, pourAfficher, rangs, rangsDeLEpreuve, type Copie } from '@/lib/sis/calcul';
import { examinerLAppreciation } from '@/lib/sis/appreciation';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** Les couples (classe, matière) que cette personne **enseigne** cette année. */
async function sesCharges(base: ReturnType<typeof baseSis>, personneId: string | null, annee: string) {
  if (!personneId) return [];

  return base
    .selectDistinct({ classeId: affectations.classeId, matiereId: affectations.matiereId })
    .from(affectations)
    .where(and(eq(affectations.personneId, personneId), eq(affectations.annee, annee)));
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'appreciations', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const p = request.nextUrl.searchParams;
  const devoirDemande = (p.get('devoir') ?? '').trim();

  try {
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
      if (!epreuve) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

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

      if (lisibles.length === 0) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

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

      return NextResponse.json({
        annee,
        forme: 'devoir',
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
      });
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
          trimestre: d.trimestre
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

    return NextResponse.json({
      annee,
      forme: 'trimestre',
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
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les appréciations ne se sont pas lues', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **PUT — poser une appréciation, ou l'effacer.**
 *
 * **Le professeur n'écrit que dans sa matière.** La règle 29 lui ouvre les
 * moyennes de toutes les matières de ses classes — il fait équipe —, mais
 * commenter à la place d'un collègue n'est pas faire équipe.
 *
 * **Un champ vidé retire la ligne** (règle 9) : une ligne vide dirait « le
 * professeur n'a rien à dire », ce qui est une appréciation, alors que
 * l'absence de ligne dit « il n'a pas encore écrit », ce qui est un état.
 */
export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'appreciations', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const personneId = typeof corps.personneId === 'string' ? corps.personneId.trim() : '';
  const devoirId = typeof corps.devoirId === 'string' ? corps.devoirId.trim() : '';
  const trimestre = typeof corps.trimestre === 'number' ? corps.trimestre : NaN;

  if (!personneId) {
    return NextResponse.json({ error: 'sans_eleve', champs: ['personneId'] }, { status: 400 });
  }

  /**
   * **Une appréciation, ou l'autre — jamais les deux.** Un corps qui porterait
   * un devoir *et* un trimestre ne dirait pas laquelle on écrit, et il
   * faudrait choisir à la place de l'auteur.
   */
  const surUnDevoir = !!devoirId;
  const surUnTrimestre = Number.isInteger(trimestre) && trimestre >= 1 && trimestre <= 3;

  if (surUnDevoir === surUnTrimestre) {
    return NextResponse.json(
      { error: 'appreciation_sans_objet', champs: ['devoirId', 'trimestre'] },
      { status: 400 }
    );
  }

  const examen = examinerLAppreciation(corps.texte);

  if (!examen.ok) {
    return NextResponse.json(
      { error: examen.refus, longueur: examen.longueur, champs: ['texte'] },
      { status: 400 }
    );
  }

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const charges = portee.toutes ? null : await sesCharges(base, portee.personneId, annee);

    /** La classe de l'élève cette année — c'est elle qui décide de la portée. */
    const [inscrit] = await base
      .select({ classeId: inscriptions.classeId })
      .from(inscriptions)
      .where(and(eq(inscriptions.personneId, personneId), eq(inscriptions.annee, annee)))
      .limit(1);

    if (!inscrit) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /** La matière visée : celle du devoir, ou celle que le corps nomme. */
    let matiereId: string | null = null;

    if (surUnDevoir) {
      const [epreuve] = await base
        .select({ matiereId: periodes.matiereId })
        .from(devoirs)
        .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
        .where(eq(devoirs.id, devoirId))
        .limit(1);

      if (!epreuve) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      matiereId = epreuve.matiereId;
    } else {
      matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : null;
    }

    if (!matiereId) {
      return NextResponse.json({ error: 'matiere_manquante', champs: ['matiereId'] }, { status: 409 });
    }

    /**
     * **Hors de sa charge, l'objet n'existe pas.** Un 403 confirmerait que
     * cet élève est dans cette matière ; le 404 est la même réponse que pour
     * un identifiant inventé.
     */
    const sienne =
      portee.toutes || !!charges?.some((c) => c.classeId === inscrit.classeId && c.matiereId === matiereId);

    if (!sienne) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [auteur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    let pose = false;

    if (surUnDevoir) {
      const ou = and(
        eq(appreciationsDeDevoir.devoirId, devoirId),
        eq(appreciationsDeDevoir.personneId, personneId)
      );

      if (examen.action === 'retirer') {
        await base.delete(appreciationsDeDevoir).where(ou);
      } else {
        await base
          .insert(appreciationsDeDevoir)
          .values({
            id: crypto.randomUUID(),
            devoirId,
            personneId,
            texte: examen.texte,
            ecritePar: auteur?.id ?? null
          })
          .onConflictDoUpdate({
            target: [appreciationsDeDevoir.devoirId, appreciationsDeDevoir.personneId],
            set: { texte: examen.texte, ecritePar: auteur?.id ?? null, ecriteLe: new Date() }
          });
        pose = true;
      }
    } else {
      const ou = and(
        eq(appreciationsDeTrimestre.annee, annee),
        eq(appreciationsDeTrimestre.trimestre, trimestre),
        eq(appreciationsDeTrimestre.classeId, inscrit.classeId),
        eq(appreciationsDeTrimestre.matiereId, matiereId),
        eq(appreciationsDeTrimestre.personneId, personneId)
      );

      if (examen.action === 'retirer') {
        await base.delete(appreciationsDeTrimestre).where(ou);
      } else {
        await base
          .insert(appreciationsDeTrimestre)
          .values({
            id: crypto.randomUUID(),
            annee,
            trimestre,
            classeId: inscrit.classeId,
            matiereId,
            personneId,
            texte: examen.texte,
            ecritePar: auteur?.id ?? null
          })
          .onConflictDoUpdate({
            target: [
              appreciationsDeTrimestre.annee,
              appreciationsDeTrimestre.trimestre,
              appreciationsDeTrimestre.classeId,
              appreciationsDeTrimestre.matiereId,
              appreciationsDeTrimestre.personneId
            ],
            set: { texte: examen.texte, ecritePar: auteur?.id ?? null, ecriteLe: new Date() }
          });
        pose = true;
      }
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'appreciation',
      objetId: surUnDevoir ? devoirId : `${annee}-T${trimestre}-${matiereId}`,
      // **Jamais le texte.** La trace dit qu'on a écrit, pas ce qu'on a écrit :
      // une appréciation est une appréciation, et le journal n'est pas sa copie.
      detail: `${pose ? 'posée' : 'retirée'} — ${personneId}`
    });

    return NextResponse.json({ pose, texte: examen.action === 'poser' ? examen.texte : '' });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : l’appréciation ne s’est pas écrite', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
