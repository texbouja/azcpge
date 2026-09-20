/**
 * GET /api/sis/edt — l'emploi du temps d'une semaine.
 *
 * **Le professeur ne se lit pas, il se déduit.** La séance porte sa classe et
 * sa matière ; l'affectation dit qui les tient, la base garantissant qu'il n'y
 * en a qu'un (index `affectations_un_professeur`). Une séance peut nommer un
 * **remplaçant**, et c'est la seule fois où quelqu'un est écrit ici.
 *
 * **Les heures sortent telles qu'elles sont en base** — murales, sans fuseau.
 * Les convertir en instant pour les rendre, c'est le décalage assuré au
 * changement d'heure : ce qui se dit « huit heures » dans un couloir se dit
 * « huit heures » toute l'année.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, gte, lt, or } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, matieres, periodes, personnes, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const classeId = (p.get('classe') ?? '').trim();
  const dePuis = (p.get('du') ?? '').trim();
  const jusqua = (p.get('au') ?? '').trim();
  // `?prof=moi` : l'emploi du temps de qui demande, sans jamais accepter
  // l'identifiant d'un autre — la portée se pose ici, pas dans l'écran.
  const sien = p.get('prof') === 'moi';

  if (!dePuis || !jusqua) {
    return NextResponse.json({ error: 'periode_manquante', champs: ['du', 'au'] }, { status: 400 });
  }

  try {
    const base = baseSis();

    let moi: string | null = null;

    if (sien) {
      const [p] = await base
        .select({ id: personnes.id })
        .from(personnes)
        .where(eq(personnes.email, verdict.garde.adresse))
        .limit(1);
      // **Sans fiche, « mes séances » n'a pas de sens** — c'est le cas de
      // l'administration applicative, qui n'enseigne pas. L'écran doit le
      // savoir pour ouvrir sur une classe au lieu d'une grille vide qui
      // ressemble à une panne.
      if (!p) return NextResponse.json({ seances: [], aUneFiche: false, peutEcrire: verdict.garde.ecrit('edt') });
      moi = p.id;
    }

    const prof = { id: personnes.id, nom: personnes.nom, prenom: personnes.prenom };

    const lignes = await base
      .select({
        id: seances.id,
        type: seances.type,
        debut: seances.debut,
        fin: seances.fin,
        salle: seances.salle,
        groupeId: seances.groupeId,
        appelLe: seances.appelLe,
        regleId: seances.regleId,
        classe: classes.nom,
        classeId: seances.classeId,
        matiere: matieres.nom,
        matiereCourt: matieres.nomCourt,
        // **Ce qui descend d'une période n'a pas de matière** — un DS, des
        // vacances, un conseil. Sans son libellé, la grille n'aurait rien à
        // écrire dans la case, et une case vide ressemble à un défaut.
        libellePeriode: periodes.libelle,
        titulaireNom: prof.nom,
        titulairePrenom: prof.prenom,
        titulaireId: prof.id,
        remplacantId: seances.remplacantId
      })
      .from(seances)
      .leftJoin(classes, eq(classes.id, seances.classeId))
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .leftJoin(periodes, eq(periodes.id, seances.periodeId))
      // La déduction, en une jointure : classe + matière + année → l'affecté.
      .leftJoin(
        affectations,
        and(
          eq(affectations.classeId, seances.classeId),
          eq(affectations.matiereId, seances.matiereId),
          eq(affectations.annee, seances.annee)
        )
      )
      .leftJoin(personnes, eq(personnes.id, affectations.personneId))
      .where(
        and(
          gte(seances.debut, `${dePuis} 00:00:00`),
          lt(seances.debut, `${jusqua} 23:59:59`),
          classeId ? eq(seances.classeId, classeId) : undefined,
          // « Ses » séances : celles qu'il tient, et celles qu'il remplace.
          moi ? or(eq(affectations.personneId, moi), eq(seances.remplacantId, moi)) : undefined
        )
      )
      .orderBy(asc(seances.debut), asc(classes.nom));

    return NextResponse.json({
      seances: lignes.map((l) => ({
        id: l.id,
        type: l.type,
        debut: l.debut,
        fin: l.fin,
        salle: l.salle,
        groupe: l.groupeId,
        classe: l.classe,
        classeId: l.classeId,
        matiere: l.matiere,
        matiereCourt: l.matiereCourt,
        libellePeriode: l.libellePeriode,
        professeur: l.titulaireNom ? nomAffiche(l.titulairePrenom ?? '', l.titulaireNom) : null,
        remplace: !!l.remplacantId,
        appelFait: !!l.appelLe,
        regleId: l.regleId
      })),
      aUneFiche: true,
      peutEcrire: verdict.garde.ecrit('edt')
    });
  } catch (error) {
    logger.error('SIS : l’emploi du temps a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
