import { NextRequest, NextResponse } from 'next/server';
import postgres from 'postgres';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { requireAdminAuth, getClientIP } from '@/lib/admin/session';
import { auditLog } from '@/lib/admin/audit';
import { getStalwartCredentials, type StalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis } from '@/lib/sis/session';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { couple, lireDesOctets, lireLeModule, poserLePlafondPropre, poserLesPlafondsDuStatut, STATUTS, type StatutAPlafond } from '@/lib/sis/module-plafonds';
import { alignerLesPlafonds } from '@/lib/taches/plafonds';
import { logger } from '@/lib/logger';

/**
 * GET / PUT /api/admin/plafonds — **le module des plafonds** (0.10.4, lot 5).
 *
 * Deux portes, les deux exigées : la session de la console, et le rôle
 * `admin` dans le socle — l'administrateur applicatif seul. Un plafond de
 * Stalwart changé s'applique aussitôt, au nom de qui le change ; ce qui n'a
 * pu l'être, le rattrapage de la nuit le fait.
 */
async function garde(request: NextRequest): Promise<{ creds: StalwartCredentials } | { reponse: NextResponse }> {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) return { reponse: auth.error };
  const creds = await getStalwartCredentials(request);
  if (!creds) return { reponse: NextResponse.json({ error: 'sans_session' }, { status: 400 }) };
  const session = await sessionSis(creds);
  if (!session.ok || !session.roles?.includes('admin')) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { creds };
}

/** Aligne Stalwart sur les plafonds en base ; rend le nombre de comptes alignés, ou nul sur échec. */
async function aligner(creds: StalwartCredentials): Promise<number | null> {
  const sql = postgres(process.env.SIS_DATABASE_URL ?? '', { prepare: false, max: 1 });
  try {
    return await alignerLesPlafonds({ sql, creds, pourDeVrai: true, journal: () => undefined });
  } catch (error) {
    logger.warn('Plafonds : l’alignement immédiat a échoué, la nuit le fera', { error: error instanceof Error ? error.message : 'inconnu' });
    return null;
  } finally {
    await sql.end();
  }
}

export async function GET(request: NextRequest) {
  const g = await garde(request);
  if ('reponse' in g) return g.reponse;
  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    return NextResponse.json(await lireLeModule(base, fuseau));
  } catch (error) {
    logger.error('Plafonds : le module est injoignable', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

/**
 * PUT `{ statut, quota, plafond }` — les plafonds d'un statut ;
 * PUT `{ adresse, quota, plafond }` — le plafond propre d'une personne, retiré
 * si les deux sont vides. En octets.
 */
export async function PUT(request: NextRequest) {
  const g = await garde(request);
  if ('reponse' in g) return g.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const quota = lireDesOctets(corps.quota);
  const plafond = lireDesOctets(corps.plafond);
  if (quota === false) return NextResponse.json({ error: 'valeur_invalide', champ: 'quota' }, { status: 400 });
  if (plafond === false) return NextResponse.json({ error: 'valeur_invalide', champ: 'plafond' }, { status: 400 });
  const incoherent = couple(quota, plafond);
  if (incoherent) return NextResponse.json({ error: incoherent }, { status: 400 });

  const base = baseSis();
  const par = g.creds.username.trim().toLowerCase();
  try {
    if (typeof corps.statut === 'string') {
      if (!(STATUTS as readonly string[]).includes(corps.statut)) return NextResponse.json({ error: 'statut_inconnu' }, { status: 400 });
      if (quota === null || plafond === null) return NextResponse.json({ error: 'valeur_requise' }, { status: 400 });
      await poserLesPlafondsDuStatut(base, corps.statut as StatutAPlafond, quota, plafond, par);
      await auditLog('quotas.statut', { statut: corps.statut, quota, plafond }, getClientIP(request));
    } else if (typeof corps.adresse === 'string' && corps.adresse.trim()) {
      const adresse = corps.adresse.trim().toLowerCase();
      const [connue] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
      if (!connue) return NextResponse.json({ error: 'personne_inconnue' }, { status: 404 });
      await poserLePlafondPropre(base, adresse, quota, plafond, par);
      await auditLog('quotas.personne', { adresse, quota, plafond }, getClientIP(request));
    } else {
      return NextResponse.json({ error: 'cible_manquante' }, { status: 400 });
    }
    return NextResponse.json({ alignes: await aligner(g.creds) });
  } catch (error) {
    logger.error('Plafonds : l’écriture a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
