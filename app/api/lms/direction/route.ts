import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, lte } from 'drizzle-orm';
import { affectations, cahierEntrees, cohortes, lmsPublications, lmsPublicationsClasses, personnes, seances, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { tousLesCours } from '@/lib/lms/cours';
import { piecesDesSeances } from '@/lib/lms/cahier-pieces';
import { TYPES_DU_CAHIER, entreeManquante } from '@/lib/lms/cahier-regles';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { decalerJour } from '@/lib/lms/periode';
import { heureMuraleDuCentre, instantDeLHeureMurale } from '@/lib/sis/horloge';
import { nomAffiche } from '@/lib/sis/noms';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/direction?du=AAAA-MM-JJ&au=AAAA-MM-JJ — **le LMS de la
 * direction, sur une période** (chantier 0.26) : tous les cours de l'année,
 * chacun avec ses enseignants, ses publications de la période, ses séances
 * de cours et de TP et leur cahier. `quoi=publications|cahier` (0.26.1) :
 * l'écran ne reçoit que sa part, l'autre arrive vide.
 *
 * Pour qui voit tout (`consulter_tout`) ; les autres reçoivent 404. Les jours
 * sont muraux : la période se borne en heures du centre, et l'instant d'une
 * publication s'y compare converti par le fuseau du centre.
 */
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    if (!acteur.tout) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const p = request.nextUrl.searchParams;
    const aujourdhui = acteur.maintenant.slice(0, 10);
    const du = JOUR.test(p.get('du') ?? '') ? (p.get('du') as string) : aujourdhui;
    const au = JOUR.test(p.get('au') ?? '') ? (p.get('au') as string) : du;
    const annee = acteur.anneeCourante;
    // Chaque écran ne lit que sa part (0.26.1) ; sans `quoi`, les deux.
    const quoi = p.get('quoi');
    const lirePublications = quoi !== 'cahier';
    const lireSeances = quoi !== 'publications';
    const base = acteur.base;

    const cours = (await tousLesCours(base)).filter((c) => c.annee === annee);
    const [lesTrimestres, profs, pubs, lesSeances] = await Promise.all([
      base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)).orderBy(asc(trimestres.rang)),
      base
        .select({ classeId: affectations.classeId, matiereId: affectations.matiereId, prenom: personnes.prenom, nom: personnes.nom })
        .from(affectations)
        .innerJoin(personnes, eq(personnes.id, affectations.personneId))
        .where(eq(affectations.annee, annee)),
      !lirePublications ? [] : base
        .select({ id: lmsPublications.id, titre: lmsPublications.titre, categorieId: lmsPublications.categorieId, matiereId: lmsPublications.matiereId, publieeLe: lmsPublications.publieeLe, classeId: lmsPublicationsClasses.classeId })
        .from(lmsPublications)
        .innerJoin(lmsPublicationsClasses, eq(lmsPublicationsClasses.publicationId, lmsPublications.id))
        .where(
          and(
            eq(lmsPublications.annee, annee),
            isNotNull(lmsPublications.publieeLe),
            isNull(lmsPublications.retireeLe),
            // Ce que l'auteur a fermé à la direction n'y paraît pas (0.20.7).
            eq(lmsPublications.directionAccede, true),
            // La période en heures du centre, convertie une fois en instants.
            gte(lmsPublications.publieeLe, instantDeLHeureMurale(`${du}T00:00`, acteur.fuseau)),
            lt(lmsPublications.publieeLe, instantDeLHeureMurale(`${decalerJour(au, 1)}T00:00`, acteur.fuseau))
          )
        )
        .orderBy(asc(lmsPublications.publieeLe)),
      !lireSeances ? [] : base
        .select({
          id: seances.id,
          classeId: seances.classeId,
          matiereId: seances.matiereId,
          type: seances.type,
          debut: seances.debut,
          fin: seances.fin,
          groupe: cohortes.nom,
          mode: cahierEntrees.mode,
          notions: cahierEntrees.notions,
          travail: cahierEntrees.travail,
          travailPour: cahierEntrees.travailPour
        })
        .from(seances)
        .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
        .leftJoin(cahierEntrees, eq(cahierEntrees.seanceId, seances.id))
        .where(
          and(
            eq(seances.annee, annee),
            inArray(seances.type, [...TYPES_DU_CAHIER]),
            gte(seances.debut, `${du} 00:00:00`),
            lte(seances.debut, `${au} 23:59:59`)
          )
        )
        .orderBy(asc(seances.debut))
    ]);

    const pieces = await piecesDesSeances(acteur, lesSeances.filter((s) => s.mode).map((s) => s.id));
    const maintenant = acteur.maintenant.replace('T', ' ');
    const { miseEnService } = await lireLaConfiguration(acteur.base);
    const cle = (classeId: string, matiereId: string | null) => `${classeId}|${matiereId ?? ''}`;

    return NextResponse.json({
      aujourdhui,
      lmsId: acteur.lmsId,
      trimestres: lesTrimestres.map((t) => ({ rang: t.rang, debut: t.debut.slice(0, 10), fin: t.fin.slice(0, 10) })),
      cours: cours.map((c) => {
        const k = cle(c.classeId, c.matiereId);
        const sesSeances = lesSeances.filter((s) => cle(s.classeId, s.matiereId) === k);
        const passees = sesSeances.filter((s) => s.fin.slice(0, 16) <= maintenant);
        const manque = (s: (typeof sesSeances)[number]) => entreeManquante({ fin: s.fin, entree: s.mode }, maintenant, miseEnService);
        return {
          classeId: c.classeId,
          classe: c.classe,
          niveau: c.niveau,
          matiereId: c.matiereId,
          matiere: c.matiere,
          rang: c.rang,
          enseignants: profs.filter((x) => cle(x.classeId, x.matiereId) === k).map((x) => nomAffiche(x.prenom, x.nom)),
          publications: pubs
            .filter((x) => cle(x.classeId, x.matiereId) === k)
            .map((x) => ({ id: x.id, titre: x.titre, categorieId: x.categorieId, publieeLeMurale: heureMuraleDuCentre(x.publieeLe as Date, acteur.fuseau) })),
          seances: sesSeances.map((s) => ({
            id: s.id,
            type: s.type,
            debut: s.debut,
            fin: s.fin,
            groupe: s.groupe,
            passee: s.fin.slice(0, 16) <= maintenant,
            manque: manque(s),
            entree: s.mode ? { mode: s.mode, notions: s.notions ?? [], travail: s.travail ?? '', travailPour: s.travailPour, pieces: pieces.get(s.id) ?? [] } : null
          })),
          passees: passees.length,
          sansEntree: passees.filter(manque).length
        };
      })
    });
  } catch (error) {
    return echec(error);
  }
}
