/**
 * Les paramètres du centre — ce que le règlement décide.
 *
 * **Ils se lisent plus largement qu'ils ne s'écrivent.** Le délai de
 * justification concerne tout le monde : l'élève qui veut savoir combien de
 * temps il lui reste, le professeur qui explique la règle. Le changer est une
 * décision de direction.
 *
 * Chaque écriture laisse une trace nominative. Un règlement qui change sans
 * qu'on sache qui l'a changé n'est plus un règlement.
 */
import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import {
  CLE_DELAI,
  CLE_FUSEAU,
  CLE_SCAN_PAGES,
  pagesDeScanLisibles,
  ConfigurationIncomplete,
  delaiLisible,
  fuseauLisible,
  lireLaConfiguration
} from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  // `consulter` sur l'écran des absences : la règle se lit par qui la subit —
  // l'élève qui veut savoir ce qu'il lui reste, le professeur qui l'explique.
  const verdict = await exigerEcran(request, 'absences', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const configuration = await lireLaConfiguration(baseSis());

    return NextResponse.json({ ...configuration, peutEcrire: verdict.garde.ecrit('parametres') });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      // Le manque se nomme : une valeur inventée ici se propagerait en
      // silence dans tous les calculs de délai.
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les paramètres n’ont pas pu se lire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'parametres', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as { delaiJustificationHeures?: unknown; fuseau?: unknown; scanPagesMax?: unknown };

  const aPoser: Array<{ cle: string; valeur: string }> = [];

  if (corps.delaiJustificationHeures !== undefined) {
    const delai = delaiLisible(corps.delaiJustificationHeures);
    if (!delai) {
      return NextResponse.json({ error: 'delai_invalide', champs: ['delaiJustificationHeures'] }, { status: 400 });
    }
    aPoser.push({ cle: CLE_DELAI, valeur: String(delai) });
  }

  if (corps.fuseau !== undefined) {
    const fuseau = fuseauLisible(corps.fuseau);
    if (!fuseau) {
      return NextResponse.json({ error: 'fuseau_invalide', champs: ['fuseau'] }, { status: 400 });
    }
    aPoser.push({ cle: CLE_FUSEAU, valeur: fuseau });
  }

  if (corps.scanPagesMax !== undefined) {
    const pages = pagesDeScanLisibles(corps.scanPagesMax);
    if (!pages) {
      return NextResponse.json({ error: 'pages_invalides', champs: ['scanPagesMax'] }, { status: 400 });
    }
    aPoser.push({ cle: CLE_SCAN_PAGES, valeur: String(pages) });
  }

  if (aPoser.length === 0) {
    return NextResponse.json({ error: 'rien_a_poser' }, { status: 400 });
  }

  try {
    const base = baseSis();

    for (const { cle, valeur } of aPoser) {
      await base
        .insert(parametres)
        .values({ cle, valeur, modifiePar: garde.adresse })
        .onConflictDoUpdate({
          target: parametres.cle,
          set: { valeur, modifiePar: garde.adresse, modifieLe: sql`now()` }
        });

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'parametre',
        objetId: cle,
        detail: valeur
      });
    }

    return NextResponse.json(await lireLaConfiguration(base));
  } catch (error) {
    logger.error('SIS : les paramètres n’ont pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
