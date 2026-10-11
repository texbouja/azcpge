import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { accesAccordes, oauthClient } from '@/db/schema/identite';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / POST / DELETE /api/identite/acces-overleaf — **Overleaf pour les
 * élèves** (0.07.1). Overleaf est réservé aux professeurs ; sisadmin@ l'ouvre
 * à l'élève qui le demande, et le lui retire. Les autres : 404.
 */
type Verdict = Awaited<ReturnType<typeof exigerEcran>>;

async function lAdministration(request: NextRequest): Promise<{ verdict: Extract<Verdict, { ok: true }> } | { reponse: Response }> {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  if (!verdict.garde.session.roles.includes('admin')) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { verdict };
}

/** Le client Overleaf, par son nom : le seul client réservé du socle. */
async function clientOverleaf(): Promise<string | null> {
  const [c] = await baseSis().select({ id: oauthClient.clientId }).from(oauthClient).where(eq(oauthClient.name, 'Overleaf')).limit(1);
  return c?.id ?? null;
}

async function lesEleves() {
  return baseSis()
    .select({ adresse: personnes.email, nom: personnes.nom, prenom: personnes.prenom })
    .from(personnes)
    .where(and(eq(personnes.statut, 'eleve'), isNotNull(personnes.email)))
    .orderBy(asc(personnes.nom), asc(personnes.prenom));
}

export async function GET(request: NextRequest) {
  const a = await lAdministration(request);
  if ('reponse' in a) return a.reponse;
  try {
    const client = await clientOverleaf();
    if (!client) return NextResponse.json({ error: 'client_absent' }, { status: 409 });
    const [accordes, eleves] = await Promise.all([
      baseSis().select({ adresse: accesAccordes.adresse, accordeLe: accesAccordes.accordeLe }).from(accesAccordes).where(eq(accesAccordes.clientId, client)),
      lesEleves()
    ]);
    const nomDe = new Map(eleves.map((e) => [(e.adresse ?? '').toLowerCase(), `${e.nom} ${e.prenom}`]));
    return NextResponse.json({
      accordes: accordes
        .map((x) => ({ adresse: x.adresse, nom: nomDe.get(x.adresse) ?? x.adresse, accordeLe: x.accordeLe }))
        .sort((x, y) => x.nom.localeCompare(y.nom, 'fr')),
      eleves: eleves.map((e) => ({ adresse: (e.adresse ?? '').toLowerCase(), nom: `${e.nom} ${e.prenom}` }))
    });
  } catch (error) {
    return echec(error);
  }
}

async function changer(request: NextRequest, accorder: boolean) {
  const a = await lAdministration(request);
  if ('reponse' in a) return a.reponse;
  try {
    const corps = (await request.json().catch(() => ({}))) as { adresse?: unknown };
    const adresse = typeof corps.adresse === 'string' ? corps.adresse.trim().toLowerCase() : '';
    const client = await clientOverleaf();
    if (!client) return NextResponse.json({ error: 'client_absent' }, { status: 409 });
    // Un élève du centre, et lui seul : le rôle `tutor` suffit aux autres.
    if (!(await lesEleves()).some((e) => (e.adresse ?? '').toLowerCase() === adresse)) return NextResponse.json({ error: 'eleve_inconnu' }, { status: 400 });
    const base = baseSis();
    if (accorder) {
      await base.insert(accesAccordes).values({ clientId: client, adresse, accordePar: a.verdict.garde.adresse }).onConflictDoNothing();
    } else {
      await base.delete(accesAccordes).where(and(eq(accesAccordes.clientId, client), eq(accesAccordes.adresse, adresse)));
    }
    await tracer({
      sujet: a.verdict.garde.adresse,
      role: a.verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'acces_overleaf',
      objetId: adresse,
      detail: accorder ? 'Overleaf ouvert' : 'Overleaf fermé'
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export const POST = (request: NextRequest) => changer(request, true);
export const DELETE = (request: NextRequest) => changer(request, false);
