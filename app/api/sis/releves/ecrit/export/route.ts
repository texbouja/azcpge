/**
 * GET /api/sis/releves/ecrit/export — **le relevé de l'écrit en classeur**
 * (chantier 0.04.11, lot 2) : ce que l'onglet montre, dans la même portée.
 *
 * - `vue=matiere` (*Par matière*) : `classe` (son nom), `matiere`,
 *   `trimestre` — les filtres de l'onglet ;
 * - `vue=eleve` (*Par élève*) : `classes` (identifiants, séparés par des
 *   virgules) et `grilles` — la grille de coefficients choisie par filière,
 *   `filiere:id`, vide pour la moyenne simple.
 *
 * L'élève n'exporte pas : il lit son relevé à l'écran.
 */
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { grillesDuReleve } from '@/lib/sis/releve-par-matiere';
import { chargerLesFichesDeClasse } from '@/lib/sis/classe-fiches';
import { feuillesParEleve, feuillesParMatiere, type ClasseParEleve, type Feuille } from '@/lib/sis/export-releves';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  if (garde.session.roles.includes('eleve') && !garde.peut('notes', 'saisir')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  const p = request.nextUrl.searchParams;
  const vue = p.get('vue') === 'eleve' ? 'eleve' : 'matiere';
  try {
    const base = baseSis();
    const aujourdhui = jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau);
    const annee = anneeScolaire(aujourdhui);
    let feuilles: Feuille[];

    if (vue === 'matiere') {
      const classe = p.get('classe') ?? '';
      const matiere = p.get('matiere') ?? '';
      const trimestre = /^[1-3]$/.test(p.get('trimestre') ?? '') ? Number(p.get('trimestre')) : null;
      const grilles = (await grillesDuReleve(base, garde, annee)).filter((g) => (!classe || g.classe === classe) && (!matiere || g.matiereId === matiere));
      feuilles = feuillesParMatiere(grilles, { trimestre });
    } else {
      if (!garde.peut('classes', 'consulter')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const ids = (p.get('classes') ?? '').split(',').filter(Boolean);
      const choisies = new Map((p.get('grilles') ?? '').split(',').filter(Boolean).map((x) => [x.split(':')[0], x.split(':')[1] ?? ''] as const));
      const classes: ClasseParEleve[] = [];
      for (const classeId of ids) {
        const c = await chargerLesFichesDeClasse(base, { classeId, garde });
        if (!c.ok || !c.fiches.length) continue;
        const voulue = c.filiere ? choisies.get(c.filiere) : '';
        const ponderation = voulue === '' ? null : (c.grilles.find((g) => g.id === voulue) ?? c.grilles.find((g) => g.parDefaut) ?? null);
        classes.push({ classe: c.classe.nom, niveau: c.niveau, ponderation, fiches: c.fiches });
      }
      // Dans l'ordre du centre, non dans celui où l'on a coché.
      feuilles = feuillesParEleve(classes.sort((a, b) => a.classe.localeCompare(b.classe, 'fr', { numeric: true })));
    }

    if (!feuilles.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });
    const octets = await writeExcelFile(feuilles as never).toBuffer();
    const nom = `releve-ecrit-${vue === 'eleve' ? 'par-eleve' : 'par-matiere'}-${aujourdhui}.xlsx`;
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nom}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : l’export du relevé de l’écrit a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'export_impossible' }, { status: 503 });
  }
}
