/**
 * **La grille des colles** (chantier 0.22, lot 2).
 *
 * Une décision administrative, pour l'année : la direction pose, matière par
 * matière, les rubriques et leur maximum. Le staff et le colleur la lisent ;
 * le colleur note avec (lot 7).
 *
 * **La note d'une colle est la somme des rubriques.** Aucun total ne
 * s'enregistre : le total des maxima se calcule à la lecture.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { grilleColles, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireRubriques, totalDesMaxima } from '@/lib/sis/grille-colles';
import { logger } from '@/lib/logger';

async function anneeCourante(base: ReturnType<typeof baseSis>): Promise<string> {
  const configuration = await lireLaConfiguration(base);
  return anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
}

function echec(error: unknown, quoi: string) {
  if (error instanceof ConfigurationIncomplete) {
    return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
  }

  logger.error(`SIS : la grille des colles ne s’est pas ${quoi}`, {
    error: error instanceof Error ? error.message : 'inconnu'
  });

  return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'grille_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const annee = await anneeCourante(base);

    const rubriques = await base
      .select({
        id: grilleColles.id,
        matiereId: grilleColles.matiereId,
        libelle: grilleColles.libelle,
        maximum: grilleColles.maximum
      })
      .from(grilleColles)
      .where(eq(grilleColles.annee, annee))
      .orderBy(asc(grilleColles.matiereId), asc(grilleColles.rang));

    const catalogue = await base
      .select({ id: matieres.id, nom: matieres.nom, nomCourt: matieres.nomCourt })
      .from(matieres)
      .orderBy(asc(matieres.rang), asc(matieres.nom));

    return NextResponse.json({
      annee,
      matieres: catalogue,
      // Dans l'ordre des matières du centre, et seulement celles qui ont une grille.
      grille: catalogue
        .map((m) => ({
          matiereId: m.id,
          rubriques: rubriques
            .filter((r) => r.matiereId === m.id)
            .map(({ id, libelle, maximum }) => ({ id, libelle, maximum: String(Number(maximum)) }))
        }))
        .filter((g) => g.rubriques.length > 0),
      peutEcrire: verdict.garde.ecrit('grille_colles')
    });
  } catch (error) {
    return echec(error, 'lue');
  }
}

/**
 * **PUT — la grille d'une matière, en entier.**
 *
 * Elle remplace la précédente en une transaction, **en gardant l'identifiant
 * des rubriques qui restent** : les évaluations les référenceront. Une liste
 * vide retire la matière de la grille.
 */
export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'grille_colles', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : '';

  const lecture = lireRubriques(corps.rubriques);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.error, rang: lecture.rang }, { status: 400 });
  }

  try {
    const base = baseSis();

    const [matiere] = await base
      .select({ id: matieres.id, nom: matieres.nom })
      .from(matieres)
      .where(eq(matieres.id, matiereId))
      .limit(1);

    if (!matiere) {
      return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 409 });
    }

    const annee = await anneeCourante(base);
    const ou = and(eq(grilleColles.annee, annee), eq(grilleColles.matiereId, matiere.id));

    await base.transaction(async (tx) => {
      const avant = new Set((await tx.select({ id: grilleColles.id }).from(grilleColles).where(ou)).map((r) => r.id));
      // Un identifiant qui n'appartient pas à cette grille est une rubrique nouvelle.
      const gardees = new Set(lecture.rubriques.flatMap((r) => (r.id && avant.has(r.id) ? [r.id] : [])));
      const retirees = [...avant].filter((id) => !gardees.has(id));

      if (retirees.length) {
        await tx.delete(grilleColles).where(and(ou, inArray(grilleColles.id, retirees)));
      }

      for (const [rang, r] of lecture.rubriques.entries()) {
        if (r.id && gardees.has(r.id)) {
          await tx
            .update(grilleColles)
            .set({ rang, libelle: r.libelle, maximum: r.maximum })
            .where(eq(grilleColles.id, r.id));
        } else {
          await tx.insert(grilleColles).values({
            id: crypto.randomUUID(),
            annee,
            matiereId: matiere.id,
            rang,
            libelle: r.libelle,
            maximum: r.maximum
          });
        }
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'grille_colles',
      objetId: `${annee}/${matiere.id}`,
      detail: lecture.rubriques.length
        ? `${matiere.nom} : ${lecture.rubriques.length} rubrique(s), sur ${totalDesMaxima(lecture.rubriques)}`
        : `${matiere.nom} retirée de la grille`
    });

    return NextResponse.json({ matiereId: matiere.id, annee });
  } catch (error) {
    return echec(error, 'écrite');
  }
}
