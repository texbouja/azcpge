import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes, attributsDefinitions, attributsValeurs } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/moi — sa fiche, et **seulement** la sienne.
 *
 * La route ne prend aucun identifiant. Ce n'est pas une commodité : un
 * paramètre serait une porte qu'il faudrait refermer à chaque appel, et
 * l'oubli d'un seul garde ouvrirait la fiche de tout le monde. **La personne
 * se déduit du compte qui demande**, par l'adresse du centre — la clé de
 * liaison partout ailleurs.
 *
 * Une personne sans ligne en base n'est pas une erreur : `sisadmin@` et les
 * comptes de recette en sont, et ils voient une fiche vide plutôt qu'un refus.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'fiche', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();

    const lignes = await base
      .select({
        id: personnes.id,
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        statut: personnes.statut,
        etatInvitation: personnes.etatInvitation,
        mailSecondaire: personnes.mailSecondaire,
        classe: classes.nom,
        annee: inscriptions.annee,
        statutCursus: inscriptions.statutCursus,
        groupeTp: inscriptions.groupeTp
      })
      .from(personnes)
      .leftJoin(inscriptions, eq(inscriptions.personneId, personnes.id))
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(personnes.email, verdict.garde.adresse))
      .limit(1);

    if (lignes.length === 0) {
      return NextResponse.json({ personne: null, attributs: [], roles: verdict.garde.session.roles });
    }

    const personne = lignes[0];

    // Les attributs métier : ceux que le centre a définis, et la valeur de
    // cette personne quand elle existe. Ils ne vivent que dans le SIS —
    // l'annuaire Stalwart ne porte aucun champ extensible.
    const attributs = await base
      .select({
        nom: attributsDefinitions.nom,
        libelle: attributsDefinitions.libelle,
        type: attributsDefinitions.type,
        valeur: attributsValeurs.valeur
      })
      .from(attributsDefinitions)
      .leftJoin(
        attributsValeurs,
        // **Les deux conditions, pas une.** Joindre sur la seule définition
        // rendrait la valeur de n'importe qui : la fiche de soi montrerait le
        // téléphone d'un autre. La portée se pose dans la jointure, pas après.
        and(
          eq(attributsValeurs.definitionId, attributsDefinitions.id),
          eq(attributsValeurs.personneId, personne.id)
        )
      )
      .orderBy(attributsDefinitions.libelle);

    return NextResponse.json({
      personne,
      attributs: attributs.filter((a) => a.valeur !== null),
      roles: verdict.garde.session.roles
    });
  } catch (error) {
    logger.error('SIS : la fiche a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
