/**
 * GET /api/sis/conseils/[id]/export?classe=&tri= — **la grille du conseil en
 * classeur** (0.04.13 ; Sadik, 27 nov. 2026) : ce que le mode Grille montre,
 * classe et tri compris, sur les chiffres vivants. À qui voit le conseil.
 */
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { leConseilEnBase, vueVivanteDuConseil } from '@/lib/sis/conseil-en-base';
import { trierLesBulletins } from '@/lib/sis/conseil';
import { feuilleDuConseil } from '@/lib/sis/export-releves';
import { identitesDExport } from '@/lib/sis/identites-d-export';
import { liensDeLEcran } from '@/lib/sis/liens';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await contexte.params;
  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const conseil = await leConseilEnBase(base, id, configuration.fuseau);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    if (!portee.toutes && !conseil.classes.some((c) => dansLaPortee(portee, c.id))) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const { enTete, bulletins } = await vueVivanteDuConseil(base, conseil, {
      portee,
      tableau: await liensDeLEcran(base, 'notes'),
      fuseau: configuration.fuseau,
      delaiHeures: configuration.delaiJustificationHeures,
      maintenant: new Date()
    });
    const p = request.nextUrl.searchParams;
    const classe = p.get('classe') ?? '';
    const lignes = trierLesBulletins(bulletins.filter((b) => !classe || b.classeId === classe), p.get('tri') ?? '', p.get('par-classe') === '1');
    if (!lignes.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });

    const nomDeClasse = classe ? conseil.classes.find((c) => c.id === classe)?.nom : null;
    const titre = `${conseil.libelle}${nomDeClasse ? ` — ${nomDeClasse}` : ''}`;
    const feuille = feuilleDuConseil(titre, enTete, lignes, await identitesDExport(base, lignes.map((l) => l.personneId)));
    const octets = await writeExcelFile([feuille] as never).toBuffer();
    // Un nom de fichier sans accent ni signe : « Conseil-du-T1-MP.xlsx ».
    const nom = `${titre.normalize('NFD').replace(/\p{M}/gu, '').replace(/\*/g, 'etoile').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}.xlsx`;
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nom}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : l’export du conseil a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'export_impossible' }, { status: 503 });
  }
}
