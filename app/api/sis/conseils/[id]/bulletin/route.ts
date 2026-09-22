/**
 * **Le bulletin d'un élève, en PDF** (chantier 0.04, lot 9, règle 20).
 *
 * **Le bulletin est un document, pas une vue.** Ce que le conseil lit à
 * l'écran bouge (règle 16) ; ce qui sort d'ici est un objet daté, composé,
 * qu'on imprime et qu'on signe.
 *
 * **Il se recompose à chaque demande**, sur les chiffres du moment : rien de
 * ce qui se calcule ne se stocke (règle 3). Le gel des chiffres et le jeton
 * d'accès à usage unique restent à poser — ils viennent avec la remise, et
 * jusque-là cette route sert la scolarité, pas les familles.
 *
 * **Chargement partagé avec la route par lot** (`bulletins/route.ts`) :
 * `chargerLeConseilPourBulletin` porte tout ce que les deux ont en commun —
 * le conseil, sa portée, ses bulletins déjà calculés. Ce qui distingue les
 * deux routes, c'est combien d'élèves elles en tirent, pas comment le
 * conseil se charge.
 */
import { NextRequest, NextResponse } from 'next/server';
import { chargerLeConseilPourBulletin, nomDeFichier } from '@/lib/sis/bulletin-en-base';
import { sourceDuBulletin } from '@/lib/sis/bulletin';
import { composer, CompositionRefusee } from '@/lib/sis/typst';
import { exigerEcran } from '@/lib/sis/garde';
import { baseSis } from '@/db/client';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  /**
   * **Ni les professeurs ni les élèves ne voient les bulletins** — scolarité
   * et direction, exclusivement (§3 du plan). C'est pour cela que la garde
   * porte sur `tenir` et non sur `consulter` : lire un conseil n'est pas
   * produire un document officiel.
   */
  const verdict = await exigerEcran(request, 'conseils', 'tenir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const eleveId = (request.nextUrl.searchParams.get('eleve') ?? '').trim();

  if (!eleveId) {
    return NextResponse.json({ error: 'sans_eleve', champs: ['eleve'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    const chargement = await chargerLeConseilPourBulletin(base, { id, garde });

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!chargement.ok) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const { conseil, bulletins, entete } = chargement;

    const sien = bulletins.find((b) => b.personneId === eleveId);
    if (!sien) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const pdf = await composer(sourceDuBulletin(sien, entete));

    /**
     * **Journalisé à la consultation autant qu'à l'écriture** (§3 du plan) :
     * c'est la donnée la plus sensible du centre, et qui l'a sortie doit se
     * lire. La trace ne porte ni note ni appréciation.
     */
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'consultation',
      objet: 'bulletin',
      objetId: `${id}/${eleveId}`,
      detail: `« ${conseil.libelle} » — ${sien.eleve} (${sien.classe})`
    });

    const nom = nomDeFichier(['bulletin', sien.classe, sien.eleve, `T${conseil.trimestre}`], 'pdf');

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${nom}"`,
        // Un bulletin se recompose à chaque demande : le mettre en cache
        // servirait des chiffres d'avant (règle 3).
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof CompositionRefusee) {
      logger.error('SIS : le bulletin ne s’est pas composé', {
        refus: error.refus,
        detail: error.detail.slice(0, 500)
      });

      return NextResponse.json({ error: error.refus, detail: error.detail.slice(0, 2000) }, { status: 503 });
    }

    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : le bulletin a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
