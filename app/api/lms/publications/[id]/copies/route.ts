/**
 * **Le relevé du correcteur** (chantier 0.99, lots 5 et 6).
 *
 * - GET — les copies corrigées de la publication, tous correcteurs
 *   confondus (lot 13), la fourchette du devoir et s'il la règle ; ses
 *   scans qui attendent leur correction, et s'il peut en déposer.
 * - POST — déposer un scan : le PDF en corps, son nom dans `X-Nom-Fichier`
 *   (encodé). Il est allégé, puis rangé dans le dossier `Copies` de la
 *   publication. Un fichier par requête. Avec `?remplace=<copie>`, le scan
 *   remplace celui d'une copie corrigée, que la tâche refait (lot 10).
 *   Avec `?eleve=<id>&note=<n>`, une **note saisie** (lot 15) : le corps,
 *   facultatif, est le scan de la copie corrigée — allégé, sans lecture.
 *   Ces envois passent par cette route, que nginx ouvre à 150 Mo.
 */
import { NextRequest, NextResponse } from 'next/server';
import { deposer, elevesDuDevoir, laFourchette, lesCopies, saisirUneNote, sesDepots } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { PdfRefuse } from '@/lib/lms/optimiser-pdf';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

export const runtime = 'nodejs';
/**
 * Ce qu'accepte le socle par requête (`proxyClientMaxBodySize`) : un scan
 * de deux livrets dépasse 50 Mo tel que reçu, il en garde moins de 10 une
 * fois allégé — Stalwart ne reçoit que lui.
 */
const MAX_OCTETS = 150 * 1024 * 1024;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const [copies, depots, fourchette, eleves] = await Promise.all([
      lesCopies(r.acteur.base, id, r.correcteur.id, r.acteur.creds),
      sesDepots(r.acteur.base, id, r.correcteur.id, r.acteur.creds),
      laFourchette(r.acteur.base, id),
      r.depot ? elevesDuDevoir(r.acteur.base, r.publication) : Promise.resolve([])
    ]);
    return NextResponse.json({ copies, depots, deposer: r.depot !== null, fourchette, reglerLaFourchette: r.ecrire, modifier: r.ecrire, eleves });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.depot) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const longueur = Number(request.headers.get('content-length') ?? 0);
    if (longueur > MAX_OCTETS) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
    const recus = new Uint8Array(await request.arrayBuffer());
    if (recus.length > MAX_OCTETS) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
    const eleve = request.nextUrl.searchParams.get('eleve');
    if (eleve) {
      const copie = await saisirUneNote(r.acteur.base, { ...r.depot, espace: r.publication.espace, annee: r.publication.annee }, r.correcteur.id, eleve, request.nextUrl.searchParams.get('note'), recus.length ? recus : null);
      await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'copie_corrigee', objetId: copie, detail: `note saisie${recus.length ? ', avec sa copie' : ''}` });
      return NextResponse.json({ copie });
    }
    const nom = decodeURIComponent(request.headers.get('x-nom-fichier') ?? '');
    const remplace = request.nextUrl.searchParams.get('remplace') || null;
    const depot = await deposer(r.acteur.base, r.depot, r.correcteur.id, nom, recus, remplace);
    await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'copie_deposee', objetId: depot.id, detail: `${depot.nom} : ${depot.octetsRecus} → ${depot.octets} octets${remplace ? `, remplace ${remplace}` : ''}` });
    return NextResponse.json({ depot });
  } catch (error) {
    if (error instanceof PdfRefuse) return NextResponse.json({ error: error.code }, { status: error.code === 'optimisation_indisponible' ? 503 : 400 });
    return echec(error);
  }
}
