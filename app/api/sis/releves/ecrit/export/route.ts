/**
 * GET /api/sis/releves/ecrit/export — **le relevé de l'écrit en classeur**
 * (chantier 0.04.11, lot 2) : ce que l'onglet montre, dans la même portée.
 *
 * - `vue=matiere` (*Par matière*) : `classes` et `matieres` (identifiants,
 *   séparés par des virgules ; absents : toutes), `trimestre` — ce que
 *   l'onglet montre ;
 * - `vue=eleve` (*Par élève*) : `classes` (identifiants, séparés par des
 *   virgules) et `grilles` — la grille de coefficients choisie par filière,
 *   `filiere:id`, vide pour la moyenne simple.
 *
 * L'élève n'exporte pas : il lit son relevé à l'écran.
 */
import { peutExporterLesNotes } from '@/lib/sis/export-des-notes';
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { grillesDuReleve } from '@/lib/sis/releve-par-matiere';
import { chargerLesFichesDeClasse } from '@/lib/sis/classe-fiches';
import { nomDuFichierExporte } from '@/lib/sis/nom-d-export';
import { feuillesParEleve, feuillesParMatiere, type ClasseParEleve, type Feuille } from '@/lib/sis/export-releves';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { identitesDExport } from '@/lib/sis/identites-d-export';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (Sadik, 27 nov.).
  if (!peutExporterLesNotes(verdict.garde.session.ecrans)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const { garde } = verdict;
  if (garde.session.roles.includes('eleve') && !garde.peut('notes', 'saisir')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  const p = request.nextUrl.searchParams;
  const vue = p.get('vue') === 'eleve' ? 'eleve' : 'matiere';
  try {
    const base = baseSis();
    const aujourdhui = jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau);
    const annee = anneeScolaire(aujourdhui);
    let feuilles: Feuille[];
    // Ce que l'export couvre, pour nommer le fichier (0.04.11).
    let couvre: { classes: string[]; matieres: string[]; trimestres: number[] };

    if (vue === 'matiere') {
      const classesVoulues = (p.get('classes') ?? '').split(',').filter(Boolean);
      const matieresVoulues = (p.get('matieres') ?? '').split(',').filter(Boolean);
      const trimestre = /^[1-3]$/.test(p.get('trimestre') ?? '') ? Number(p.get('trimestre')) : null;
      const grilles = (await grillesDuReleve(base, garde, annee)).filter(
        (g) => (!classesVoulues.length || classesVoulues.includes(g.classeId)) && (!matieresVoulues.length || matieresVoulues.includes(g.matiereId))
      );
      const identites = await identitesDExport(base, grilles.flatMap((g) => g.eleves.map((e) => e.personneId)));
      feuilles = feuillesParMatiere(grilles, { trimestre, identites });
      const exportees = grilles.filter((g) => trimestre === null || g.devoirs.some((d) => d.trimestre === trimestre));
      couvre = { classes: exportees.map((g) => g.classe), matieres: exportees.map((g) => g.matiere), trimestres: trimestre ? [trimestre] : [] };
    } else {
      if (!garde.peut('classes', 'consulter')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const ids = (p.get('classes') ?? '').split(',').filter(Boolean);
      // Le filtre par nom de l'onglet : n'exporter que ce qui se voit.
      const q = (p.get('q') ?? '').trim().toLocaleLowerCase('fr');
      const choisies = new Map((p.get('grilles') ?? '').split(',').filter(Boolean).map((x) => [x.split(':')[0], x.split(':')[1] ?? ''] as const));
      const classes: ClasseParEleve[] = [];
      for (const classeId of ids) {
        const c = await chargerLesFichesDeClasse(base, { classeId, garde });
        if (!c.ok || !c.fiches.length) continue;
        const voulue = c.filiere ? choisies.get(c.filiere) : '';
        const ponderation = voulue === '' ? null : (c.grilles.find((g) => g.id === voulue) ?? c.grilles.find((g) => g.parDefaut) ?? null);
        const fiches = q ? c.fiches.filter((f) => f.eleve.toLocaleLowerCase('fr').includes(q)) : c.fiches;
        if (fiches.length) classes.push({ classe: c.classe.nom, niveau: c.niveau, ponderation, fiches });
      }
      // Dans l'ordre du centre, non dans celui où l'on a coché.
      const identites = await identitesDExport(base, classes.flatMap((c) => c.fiches.map((f) => f.personneId)));
      feuilles = feuillesParEleve(classes.sort((a, b) => a.classe.localeCompare(b.classe, 'fr', { numeric: true })), identites);
      couvre = { classes: classes.map((c) => c.classe), matieres: [], trimestres: [] };
    }

    if (!feuilles.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });
    const octets = await writeExcelFile(feuilles as never).toBuffer();
    const nom = nomDuFichierExporte({ type: 'ecrit', annee, ...couvre });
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
