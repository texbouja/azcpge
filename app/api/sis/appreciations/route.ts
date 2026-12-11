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
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { appreciationsDeDevoir, appreciationsDeTrimestre, devoirs, inscriptions, periodes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLesAppreciations, sesCharges } from '@/lib/sis/appreciations-en-base';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { examinerLAppreciation } from '@/lib/sis/appreciation';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'appreciations', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const p = request.nextUrl.searchParams;
  const devoirDemande = (p.get('devoir') ?? '').trim();

  try {
    const lu = await lireLesAppreciations(garde, devoirDemande);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!lu) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json(lu);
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
