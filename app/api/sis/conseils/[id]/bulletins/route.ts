/**
 * **Les bulletins d'un conseil, en un seul PDF** (chantier 0.04, lot 9,
 * règle 20).
 *
 * **Un lot n'est pas la route individuelle appelée en boucle.** Elle
 * composerait N fois : N chargements de conseil (inutile, il ne change pas
 * d'un élève à l'autre) et surtout **N processus Typst**, dont le coût fixe
 * de démarrage se paierait N fois pour rien. Ici, un seul chargement
 * (`chargerLeConseilPourBulletin`, partagé avec la route individuelle) et
 * **une seule source Typst** portant tous les bulletins, page après page —
 * donc **un seul appel** à `composer()`.
 *
 * **Sans perdre la route individuelle.** `bulletin/route.ts` (au singulier)
 * reste : produire *le* bulletin d'un élève, par exemple pour vérifier une
 * correction avant de relancer tout le lot, n'a pas à recomposer les 88
 * autres.
 *
 * **Deux formes** : le conseil entier, ou une seule de ses classes
 * (`?classe=<id>`) — un conseil en vise souvent plusieurs (règle 15), et la
 * scolarité imprime volontiers classe par classe.
 */
import { NextRequest, NextResponse } from 'next/server';
import { chargerLeConseilPourBulletin, nomDeFichier } from '@/lib/sis/bulletin-en-base';
import { sourceDesBulletins } from '@/lib/sis/bulletin';
import { composer, CompositionRefusee } from '@/lib/sis/typst';
import { exigerEcran } from '@/lib/sis/garde';
import { baseSis } from '@/db/client';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  // Même garde que le bulletin individuel : scolarité et direction, jamais
  // les professeurs ni les élèves (§3 du plan).
  const verdict = await exigerEcran(request, 'conseils', 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const classeId = (request.nextUrl.searchParams.get('classe') ?? '').trim();

  try {
    const base = baseSis();
    const chargement = await chargerLeConseilPourBulletin(base, { id, garde });

    // 404 : le refus ne renseigne pas sur l'existence. 409 nommé : rien
    // n'est gelé tant que le conseil n'est pas clos.
    if (!chargement.ok) {
      return NextResponse.json(
        { error: chargement.raison },
        { status: chargement.raison === 'non_clos' ? 409 : 404 }
      );
    }

    const { conseil, bulletins, entete } = chargement;

    const retenus = classeId ? bulletins.filter((b) => b.classeId === classeId) : bulletins;

    // Une classe inventée, ou un conseil sans aucun élève : on le nomme
    // plutôt que de laisser Typst refuser une source vide à sa façon.
    if (retenus.length === 0) {
      return NextResponse.json({ error: 'aucun_eleve', champs: ['classe'] }, { status: 400 });
    }

    const pdf = await composer(sourceDesBulletins(retenus, entete));

    /**
     * **Une trace par élève**, comme la route individuelle — un lot ne doit
     * pas rendre l'audit plus grossier que le chemin qu'il remplace : le
     * bulletin reste la donnée la plus sensible du centre (§3 du plan),
     * qu'on en sorte un ou cinquante. En parallèle plutôt qu'en séquence :
     * `tracer()` n'échoue jamais bruyamment (elle journalise elle-même sa
     * propre panne), rien n'empêche donc de les lancer de front, et c'est ce
     * qui évite que l'écriture de l'audit n'allonge la réponse d'autant de
     * fois qu'il y a d'élèves.
     */
    await Promise.all(
      retenus.map((b) =>
        tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'consultation',
          objet: 'bulletin',
          objetId: `${id}/${b.personneId}`,
          detail: `« ${conseil.libelle} » — ${b.eleve} (${b.classe}) — lot de ${retenus.length}`
        })
      )
    );

    const classe = classeId ? retenus[0].classe : null;
    const nom = nomDeFichier(
      ['bulletins', ...(classe ? [classe] : []), conseil.libelle, `T${conseil.trimestre}`],
      'pdf'
    );

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${nom}"`,
        // Un lot se recompose à chaque demande, comme un bulletin seul : le
        // mettre en cache servirait des chiffres d'avant (règle 3).
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof CompositionRefusee) {
      logger.error('SIS : le lot de bulletins ne s’est pas composé', {
        refus: error.refus,
        detail: error.detail.slice(0, 500)
      });

      return NextResponse.json({ error: error.refus, detail: error.detail.slice(0, 2000) }, { status: 503 });
    }

    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : le lot de bulletins a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
