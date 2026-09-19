import { NextRequest, NextResponse } from 'next/server';
import { eq, desc } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { constaterComptes } from '@/lib/sis/annuaire';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/personnes — la liste de l'écran Inscriptions.
 *
 * Deux dépôts, jamais confondus : la base SIS dit **qui est inscrit** (le
 * métier, l'intention), l'annuaire dit **qui a un compte** (le fait). La
 * seconde colonne se constate à chaque rendu par l'adresse, et ne se range
 * jamais en base — un duplicata vieillirait en silence.
 *
 * L'inscription est annuelle et la personne durable : la jointure prend la
 * plus récente, faute de quoi un ancien apparaîtrait sans classe et un
 * redoublant deux fois.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const lignes = await baseSis()
      .select({
        id: personnes.id,
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        statut: personnes.statut,
        etatInvitation: personnes.etatInvitation,
        classe: classes.nom,
        annee: inscriptions.annee,
        rangConcours: inscriptions.rangConcours,
        groupeTp: inscriptions.groupeTp
      })
      .from(personnes)
      .leftJoin(inscriptions, eq(inscriptions.personneId, personnes.id))
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .orderBy(personnes.nom, personnes.prenom, desc(inscriptions.annee));

    const creds = await getStalwartCredentials(request);
    const comptes = creds
      ? await constaterComptes(creds, lignes.map((l) => l.email))
      : new Map();

    return NextResponse.json({
      personnes: lignes.map((ligne) => {
        const compte = comptes.get(ligne.email.trim().toLowerCase());

        return {
          ...ligne,
          compte: compte?.etat ?? 'absent',
          roles: compte?.roles ?? []
        };
      }),
      // Ce que le navigateur a le droit de montrer — il le redemandera de
      // toute façon au garde avant d'écrire.
      peutEcrire: verdict.garde.acces === 'ecriture'
    });
  } catch (error) {
    logger.error('SIS : la liste des personnes a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'La base SIS est injoignable' }, { status: 503 });
  }
}
