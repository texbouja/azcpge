import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { getClientIP } from '@/lib/admin/session';
import { gardeAdminDuSocle } from '@/lib/admin/garde-socle';
import { auditLog } from '@/lib/admin/audit';
import { lesDevoirsAvecCopies, lireLeBudget, poidsDesCopies, poserLeBudget, supprimerLesCopies } from '@/lib/lms/budget-des-copies';
import { dossierRacine } from '@/lib/lms/publications';
import { supprimerLesOriginaux } from '@/lib/lms/originaux';
import { lireDesOctets } from '@/lib/sis/module-plafonds';
import { lireLesAdresses, lireLesAvis, poserLesAvis } from '@/lib/lms/preparer-les-copies';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { logger } from '@/lib/logger';

/**
 * GET / PUT / DELETE /api/admin/copies — **les copies des devoirs** (0.99,
 * lot 7), à l'administrateur applicatif seul : le budget du centre, ce qu'il
 * en reste, et les devoirs qui ont des copies.
 *
 * Supprimer les copies d'un devoir ne demande pas d'ouvrir son espace
 * commun : le compte des tâches, membre de `lms`, le fait. Le relevé reste.
 */
const garde = gardeAdminDuSocle;

export async function GET(request: NextRequest) {
  const g = await garde(request);
  if ('reponse' in g) return g.reponse;
  try {
    const base = baseSis();
    const [budget, avis, poids, devoirs] = await Promise.all([lireLeBudget(base), lireLesAvis(base), poidsDesCopies(base), lesDevoirsAvecCopies(base)]);
    return NextResponse.json({ budget, avis, poids, devoirs });
  } catch (error) {
    logger.error('Copies : le module est injoignable', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

/** PUT `{ budget }` — le budget des copies, en octets ; `{ avis }` — qui reçoit l'avis d'un DS ajouté (lot 8). */
export async function PUT(request: NextRequest) {
  const g = await garde(request);
  if ('reponse' in g) return g.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if ('avis' in corps) {
    const avis = lireLesAdresses(corps.avis);
    if (!avis) return NextResponse.json({ error: 'valeur_invalide' }, { status: 400 });
    try {
      await poserLesAvis(baseSis(), avis, g.creds.username.trim().toLowerCase());
      await auditLog('copies.avis', { avis }, getClientIP(request));
      return NextResponse.json({ avis });
    } catch (error) {
      logger.error('Copies : l’avis ne s’écrit pas', { error: error instanceof Error ? error.message : 'inconnu' });
      return NextResponse.json({ error: 'indisponible' }, { status: 503 });
    }
  }
  const budget = lireDesOctets(corps.budget);
  if (budget === false || budget === null) return NextResponse.json({ error: 'valeur_invalide' }, { status: 400 });
  try {
    await poserLeBudget(baseSis(), budget, g.creds.username.trim().toLowerCase());
    await auditLog('copies.budget', { budget }, getClientIP(request));
    return NextResponse.json({ budget });
  } catch (error) {
    logger.error('Copies : le budget ne s’écrit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

/**
 * DELETE `?publication=<id>` — les fichiers des copies d'un devoir, tous ; le relevé reste.
 * `&originaux=1` — ses seuls originaux (lot 9), une fois sa correction close.
 */
export async function DELETE(request: NextRequest) {
  const g = await garde(request);
  if ('reponse' in g) return g.reponse;
  const publication = request.nextUrl.searchParams.get('publication') ?? '';
  if (!publication) return NextResponse.json({ error: 'cible_manquante' }, { status: 400 });
  try {
    const base = baseSis();
    const [ecrire, lmsId] = await Promise.all([droitsDesTaches('admin:copies'), dossierRacine(base, 'compte')]);
    if (!ecrire || !lmsId) return NextResponse.json({ error: 'indisponible' }, { status: 503 });
    const originaux = request.nextUrl.searchParams.get('originaux') === '1';
    const fichiers = originaux ? await supprimerLesOriginaux(base, ecrire, lmsId, publication) : await supprimerLesCopies(base, ecrire, lmsId, publication);
    await auditLog(originaux ? 'copies.originaux' : 'copies.suppression', { publication, fichiers }, getClientIP(request));
    return NextResponse.json({ fichiers });
  } catch (error) {
    logger.error('Copies : la suppression a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
