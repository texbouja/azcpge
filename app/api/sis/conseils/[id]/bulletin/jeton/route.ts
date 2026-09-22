/**
 * **Poser un jeton d'accès au bulletin d'un élève** (chantier 0.04, lot 9,
 * §3 du plan).
 *
 * **Un acte de la direction**, comme la production du bulletin elle-même : la
 * même garde (`conseils.tenir`), et le même refus si le conseil n'est pas
 * encore clos — il n'y a alors rien à ouvrir. Elle ne remet rien : le canal
 * de remise reste au chantier 0.04.1, ici on ne fait que poser le secret et
 * le rendre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { chargerLeConseilPourBulletin } from '@/lib/sis/bulletin-en-base';
import { poserJetonDeBulletin } from '@/lib/sis/bulletin-jeton';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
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

    if (!chargement.ok) {
      return NextResponse.json(
        { error: chargement.raison },
        { status: chargement.raison === 'non_clos' ? 409 : 404 }
      );
    }

    const { conseil, bulletins } = chargement;
    const sien = bulletins.find((b) => b.personneId === eleveId);
    if (!sien) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [auteur] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    const { valeur, expireLe } = await poserJetonDeBulletin(base, {
      conseilId: id,
      personneId: eleveId,
      creePar: auteur?.id ?? null
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'bulletin_jeton',
      objetId: `${id}/${eleveId}`,
      detail: `jeton posé pour ${sien.eleve} (« ${conseil.libelle} »), expire le ${expireLe.toISOString()}`
    });

    return NextResponse.json({ valeur, expireLe: expireLe.toISOString() });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : le jeton de bulletin ne s’est pas posé', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
