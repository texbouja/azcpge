/**
 * **L'élève consomme son jeton — son bulletin, une fois** (chantier 0.04,
 * lot 9, §3 du plan).
 *
 * **Depuis son propre compte**, comme il consulte déjà son emploi du temps
 * ou ses absences (règle 29 — la classe reste la limite, ici la personne).
 * Le jeton ne remplace pas la connexion, il restreint en plus *lequel* des
 * bulletins d'un conseil ce compte peut ouvrir : la garde vérifie que
 * `personneId` du compte qui appelle est bien celui à qui le jeton a été
 * posé, jamais un identifiant pris sur parole dans l'URL.
 *
 * **404 uniforme** pour tout ce qui échoue — jeton introuvable, expiré, déjà
 * consommé, posé pour quelqu'un d'autre, conseil devenu hors de portée : le
 * refus ne dit pas lequel de ces cas s'est produit (garde.ts).
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { chargerLeConseilPourBulletin, nomDeFichier } from '@/lib/sis/bulletin-en-base';
import { consommerJetonDeBulletin, restaurerJetonDeBulletin } from '@/lib/sis/bulletin-jeton';
import { sourceDuBulletin } from '@/lib/sis/bulletin';
import { composer, CompositionRefusee } from '@/lib/sis/typst';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest, contexte: { params: Promise<{ valeur: string }> }) {
  const verdict = await exigerEcran(request, 'bulletin', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { valeur } = await contexte.params;

  try {
    const base = baseSis();

    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    if (!moi) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /** Consommé ici, avant même de recomposer quoi que ce soit : un jeton relu deux fois ne sert qu'une. */
    const jeton = await consommerJetonDeBulletin(base, { valeur, personneId: moi.id });
    if (!jeton) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    try {
      const chargement = await chargerLeConseilPourBulletin(base, { id: jeton.conseilId, garde });
      if (!chargement.ok) {
        await restaurerJetonDeBulletin(base, valeur);
        return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      }

      const { conseil, bulletins, entete } = chargement;
      const sien = bulletins.find((b) => b.personneId === jeton.personneId);
      if (!sien) {
        await restaurerJetonDeBulletin(base, valeur);
        return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      }

      const pdf = await composer(sourceDuBulletin(sien, entete));

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'consultation',
        objet: 'bulletin',
        objetId: `${conseil.id}/${sien.personneId}`,
        detail: `consultation par l’élève, jeton consommé`
      });

      const nom = nomDeFichier(['bulletin', sien.classe, sien.eleve, `T${conseil.trimestre}`], 'pdf');

      return new NextResponse(new Uint8Array(pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="${nom}"`,
          'Cache-Control': 'no-store'
        }
      });
    } catch (error) {
      /**
       * **Rien n'a été remis, le jeton redevient utilisable** — une panne de
       * composition n'est pas la faute de l'élève, et ne doit pas lui coûter
       * son unique lien.
       */
      await restaurerJetonDeBulletin(base, valeur);

      if (error instanceof CompositionRefusee) {
        logger.error('SIS : le bulletin (jeton élève) ne s’est pas composé', {
          refus: error.refus,
          detail: error.detail.slice(0, 500)
        });

        return NextResponse.json({ error: error.refus, detail: error.detail.slice(0, 2000) }, { status: 503 });
      }

      throw error;
    }
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : la consommation du jeton a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
