/**
 * GET /api/sis/colloscope/export?du=<jour> — **le planning des colles de la
 * semaine en classeur** (chantier 0.22.22) : toutes les classes, au modèle
 * que la direction distribue aux enseignants. Sans `du`, la semaine du jour
 * du centre. Les simulations n'y sont pas : la direction les ajoute.
 */
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { collesDeLaClasse, colloscopesDeLAnnee } from '@/lib/sis/colloscope-en-base';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';
import { NATURE_DE_LA_COLLE } from '@/lib/sis/natures';
import { feuilleDuPlanning, nomDuPlanning, nomsDesEnseignants } from '@/lib/sis/export-semaine-de-colles';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const demande = request.nextUrl.searchParams.get('du')?.trim() ?? '';

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    const lundi = lundiDe(JOUR.test(demande) ? demande : aujourdhui);
    // L'année de la semaine demandée, pas celle d'aujourd'hui : on exporte aussi une semaine passée.
    const annee = anneeScolaire(lundi);
    // Chaque trimestre ne date que ses semaines : tous se lisent (0.22.23, lot 3).
    const colloscopes = await colloscopesDeLAnnee(base, annee, NATURE_DE_LA_COLLE, { tous: true });
    const semaine = { debut: lundi, fin: jourDecale(lundi, 6) };
    const parClasse = await Promise.all(
      colloscopes.map(async (c) => ({ classe: c.classe, colles: (await collesDeLaClasse(base, c, annee, semaine)).semaine.filter((d) => d.etat === 'a_lieu') }))
    );
    const colles = parClasse.flatMap((x) => x.colles.map((d) => ({ ...d, classe: x.classe })));
    if (!colles.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });

    const ids = <T,>(l: Array<T | null>) => [...new Set(l.filter((x): x is T => x !== null))];
    const [colleurs, lesMatieres] = await Promise.all([
      ids(colles.map((d) => d.colleurId)).length
        ? base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, ids(colles.map((d) => d.colleurId))))
        : [],
      base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(inArray(matieres.id, ids(colles.map((d) => d.matiereId))))
    ]);
    const enseignants = nomsDesEnseignants(colleurs);
    const nomsDesMatieres = new Map(lesMatieres.map((m) => [m.id, m.nom]));

    const feuille = feuilleDuPlanning(
      lundi,
      colles.map((d) => ({
        jour: d.jour,
        debut: d.debut.slice(11, 16),
        fin: d.fin.slice(11, 16),
        matiere: nomsDesMatieres.get(d.matiereId) ?? d.matiere,
        enseignant: d.colleurId ? (enseignants.get(d.colleurId) ?? null) : null,
        classe: d.classe,
        groupe: d.groupeColle,
        salle: d.salle
      }))
    );
    const octets = await writeExcelFile([feuille] as never, { fontSize: 10 } as never).toBuffer();
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomDuPlanning(lundi)}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : l’export du planning de la semaine a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'export_impossible' }, { status: 503 });
  }
}
