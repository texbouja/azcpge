/**
 * GET /api/sis/conseils/[id]/export?classe=&tri= — **la grille du conseil en
 * classeur** (0.04.13 ; Sadik, 27 nov. 2026) : ce que le mode Grille montre,
 * classe et tri compris, sur les chiffres vivants. À qui voit le conseil.
 */
import { peutExporterLesNotes } from '@/lib/sis/export-des-notes';
import { porteeSurLesNotes } from '@/lib/sis/portee-des-notes';
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, tientLeTemps } from '@/lib/sis/portee';
import { enTeteDuConseil as enTeteDuConseilEnBase, leConseilEnBase, vueVivanteDuConseil } from '@/lib/sis/conseil-en-base';
import { filiereDuConseil, trierLesBulletins } from '@/lib/sis/conseil';
import { nomDeFeuille } from '@/lib/sis/export-releves';
import { classeurDuConseil, CELLULE_DE_LA_GRILLE, poserLaListe, type GrilleExportee } from '@/lib/sis/export-conseil';
import { figerLesValeurs } from '@/lib/formulaires/export';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { baremes, baremesLignes, matieres } from '@/db/schema';
import { identitesDExport } from '@/lib/sis/identites-d-export';
import { liensDeLEcran } from '@/lib/sis/liens';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'conseils', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (Sadik, 27 nov.).
  if (!peutExporterLesNotes(garde.session.ecrans)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const { id } = await contexte.params;
  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const conseil = await leConseilEnBase(base, id, configuration.fuseau);
    if (!conseil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    // Les classes où il intervient, colles comprises (27 nov.).
    const portee = await porteeSurLesNotes(base, garde.adresse, tientLeTemps(garde));
    if (!portee.toutes && !conseil.classes.some((c) => dansLaPortee(portee, c.id))) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    // Les grilles de la filière, et les matières de toutes : changer de grille dans le classeur ne fait manquer aucune colonne.
    const filiere = filiereDuConseil(conseil.classes.map((c) => c.niveau));
    const lesGrilles = filiere
      ? await base.select({ id: baremes.id, libelle: baremes.libelle }).from(baremes).where(eq(baremes.filiere, filiere)).orderBy(desc(baremes.parDefaut), asc(baremes.libelle))
      : [];
    const lignesDesGrilles = lesGrilles.length
      ? await base.select({ baremeId: baremesLignes.baremeId, matiereId: baremesLignes.matiereId, coefficient: baremesLignes.coefficient }).from(baremesLignes).where(inArray(baremesLignes.baremeId, lesGrilles.map((g) => g.id)))
      : [];
    const enTeteDuConseil = await enTeteDuConseilEnBase(base, conseil.id);
    const grilles: GrilleExportee[] = lesGrilles.map((g) => ({
      libelle: g.libelle,
      coefficients: new Map(lignesDesGrilles.filter((l) => l.baremeId === g.id).map((l) => [l.matiereId, Number(l.coefficient)]))
    }));
    // Un en-tête qui ne vient d'aucune grille garde sa colonne.
    const choisie = lesGrilles.find((g) => g.id === conseil.baremeId)?.libelle ?? 'Conseil';
    if (choisie === 'Conseil') grilles.unshift({ libelle: 'Conseil', coefficients: new Map(enTeteDuConseil.map((p) => [p.matiereId, p.coefficient])) });

    // Le nom court, en tête de colonne comme dans la feuille Grilles (27 nov.).
    const noms = new Map((await base.select({ id: matieres.id, nom: matieres.nom, court: matieres.nomCourt }).from(matieres)).map((m) => [m.id, m.court || m.nom]));
    const ids = [...new Set([...enTeteDuConseil.map((p) => p.matiereId), ...lignesDesGrilles.map((l) => l.matiereId)])];
    const toutes = ids.map((matiereId) => ({ matiereId, matiere: noms.get(matiereId) ?? matiereId, coefficient: 1 }));

    const { bulletins } = await vueVivanteDuConseil(
      base,
      conseil,
      { portee, tableau: await liensDeLEcran(base, 'notes'), fuseau: configuration.fuseau, delaiHeures: configuration.delaiJustificationHeures, maintenant: new Date() },
      toutes
    );
    const p = request.nextUrl.searchParams;
    const classe = p.get('classe') ?? '';
    // Le tri par moyenne générale suit celle de la grille du conseil, comme à l'écran.
    const vus = await vueVivanteDuConseil(base, conseil, { portee, tableau: await liensDeLEcran(base, 'notes'), fuseau: configuration.fuseau, delaiHeures: configuration.delaiJustificationHeures, maintenant: new Date() });
    const ordre = trierLesBulletins(vus.bulletins.filter((b) => !classe || b.classeId === classe), p.get('tri') ?? '', p.get('par-classe') === '1').map((b) => b.personneId);
    const parId = new Map(bulletins.map((b) => [b.personneId, b]));
    const lignes = ordre.map((id) => parId.get(id)!).filter(Boolean);
    if (!lignes.length) return NextResponse.json({ error: 'rien_a_exporter' }, { status: 404 });

    const nomDeClasse = classe ? conseil.classes.find((c) => c.id === classe)?.nom : null;
    const titre = `${conseil.libelle}${nomDeClasse ? ` — ${nomDeClasse}` : ''}`;
    const { feuilles, liste } = classeurDuConseil(nomDeFeuille(titre, new Set()), toutes, grilles, choisie, lignes, await identitesDExport(base, lignes.map((l) => l.personneId)));
    // Les valeurs des formules gardées, le recalcul à l'ouverture, puis la liste déroulante de la grille.
    const fflate = await import('fflate');
    const figes = fflate.unzipSync(figerLesValeurs(new Uint8Array(await writeExcelFile(feuilles as never).toBuffer()), feuilles, fflate));
    figes['xl/worksheets/sheet1.xml'] = fflate.strToU8(poserLaListe(fflate.strFromU8(figes['xl/worksheets/sheet1.xml']), CELLULE_DE_LA_GRILLE, liste));
    const octets = fflate.zipSync(figes);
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
