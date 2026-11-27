/**
 * GET /api/sis/releves/colles/export — **le relevé des colles en classeur**
 * (chantier 0.04.11, lot 3) : ce que *Relevés de colles* montre, dans sa
 * portée. `classes` et `matieres` (identifiants, séparés par des virgules ;
 * `matieres` absent : toutes), `trimestre`.
 */
import { peutExporterLesNotes } from '@/lib/sis/export-des-notes';
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { relevesDeColles } from '@/lib/sis/releve-de-colles';
import { tableauDeColles } from '@/lib/sis/tableau-de-colles';
import { feuillesDeColles } from '@/lib/sis/export-releves';
import { nomDuFichierExporte } from '@/lib/sis/nom-d-export';
import { identitesDExport } from '@/lib/sis/identites-d-export';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (Sadik, 27 nov.).
  if (!peutExporterLesNotes(verdict.garde.session.ecrans)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const p = request.nextUrl.searchParams;
  const classesVoulues = (p.get('classes') ?? '').split(',').filter(Boolean);
  const matieresVoulues = (p.get('matieres') ?? '').split(',').filter(Boolean);
  try {
    const base = baseSis();
    const releve = await relevesDeColles(base, verdict.garde);
    const bornes = releve.trimestres.find((x) => String(x.rang) === p.get('trimestre')) ?? null;
    const tableaux = releve.classes
      .filter((c) => classesVoulues.includes(c.id))
      .flatMap((c) =>
        c.matieres
          .filter((m) => !matieresVoulues.length || matieresVoulues.includes(m.id))
          .map((m) => ({ classe: c.nom, matiere: m.nom, tableau: tableauDeColles(c, m.id, bornes, releve.aujourdhui) }))
      );
    const identites = await identitesDExport(base, tableaux.flatMap((x) => x.tableau.lignes.map((l) => l.personneId)));
    const feuilles = feuillesDeColles(tableaux, identites);
    if (!feuilles.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });
    const exportes = tableaux.filter((x) => x.tableau.semaines.length > 0);
    const nom = nomDuFichierExporte({
      type: 'colles',
      annee: releve.annee,
      classes: exportes.map((x) => x.classe),
      matieres: exportes.map((x) => x.matiere),
      trimestres: bornes ? [bornes.rang] : []
    });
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
    logger.error('SIS : l’export du relevé des colles a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'export_impossible' }, { status: 503 });
  }
}
