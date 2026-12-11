/**
 * GET /api/sis/appreciations/export — **les appréciations en classeur** : ce
 * que l'écran *Appréciations* montre, dans sa portée. Sur le trimestre :
 * `trimestre`, `classe` (nom) et `matiere` (identifiant), absents : toutes ;
 * sur un devoir : `devoir`.
 */
import { peutExporterLesNotes } from '@/lib/sis/export-des-notes';
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLesAppreciations } from '@/lib/sis/appreciations-en-base';
import { feuilleDAppreciationsDuDevoir, feuillesDAppreciations } from '@/lib/sis/export-releves';
import { nomDuFichierExporte } from '@/lib/sis/nom-d-export';
import { identitesDExport } from '@/lib/sis/identites-d-export';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'appreciations', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (Sadik, 27 nov.).
  if (!peutExporterLesNotes(verdict.garde.session.ecrans)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const p = request.nextUrl.searchParams;
  const classe = (p.get('classe') ?? '').trim();
  const matiere = (p.get('matiere') ?? '').trim();
  const trimestre = Number(p.get('trimestre') ?? '1');
  try {
    const lu = await lireLesAppreciations(verdict.garde, (p.get('devoir') ?? '').trim());
    if (!lu) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });
    const base = baseSis();
    let feuilles;
    let nom: string;
    if (lu.forme === 'devoir') {
      const identites = await identitesDExport(base, lu.lignes.map((l) => l.personneId));
      feuilles = lu.lignes.length ? [feuilleDAppreciationsDuDevoir(lu.devoir, lu.lignes, identites)] : [];
      nom = nomDuFichierExporte({ type: 'appreciations', annee: lu.annee, classes: lu.lignes.map((l) => l.classe ?? ''), matieres: [lu.devoir.matiere ?? ''], trimestres: [] });
    } else {
      const cartes = lu.cartes.filter((c) => (!classe || c.classe === classe) && (!matiere || c.matiereId === matiere) && c.devoirs.some((d) => d.trimestre === trimestre));
      const identites = await identitesDExport(base, cartes.flatMap((c) => c.eleves.map((e) => e.personneId)));
      feuilles = feuillesDAppreciations(cartes, trimestre, identites);
      nom = nomDuFichierExporte({ type: 'appreciations', annee: lu.annee, classes: cartes.map((c) => c.classe), matieres: cartes.map((c) => c.matiere), trimestres: [trimestre] });
    }
    if (!feuilles.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });
    const octets = await writeExcelFile(feuilles as never).toBuffer();
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nom}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : l’export des appréciations a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'export_impossible' }, { status: 503 });
  }
}
