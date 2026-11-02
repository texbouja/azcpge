/**
 * GET /api/accueil — **l'accueil** (chantier 0.08) : la personne du bandeau,
 * et le fil côté serveur — les publications du LMS et les annonces du Mur
 * des sept derniers jours, chacune lue par la règle de son module. À tout
 * compte connecté : l'accueil n'est d'aucun module ; une source qu'on n'ouvre
 * pas reste vide.
 *
 * Le reste du fil se lit ailleurs, par le navigateur : les tâches et les
 * colles par leurs routes du SIS, le courrier par JMAP.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { compteDeLaSession } from '@/lib/notifications/compte';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { lecteurDuMur } from '@/lib/lms/mur-route';
import { personneDeLAccueil } from '@/lib/accueil-personne';
import { annoncesDuFil, nomsDesAuteurs, publicationsDuFil, type EntreeDuFil } from '@/lib/accueil-fil';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const qui = await compteDeLaSession(request);
  if ('reponse' in qui) return qui.reponse;
  try {
    const base = baseSis();
    const adresse = qui.adresse.trim().toLowerCase();
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const annee = anneeScolaire(jourDuCentre(maintenant, fuseau));

    const [personne, publications, annonces] = await Promise.all([
      personneDeLAccueil(base, adresse, annee),
      (async (): Promise<EntreeDuFil[]> => {
        const verdict = await exigerEcran(request, 'lms', 'consulter');
        if (!verdict.ok) return [];
        const acteur = await acteurDe(request, verdict.garde);
        return acteur ? publicationsDuFil(base, acteur, maintenant, fuseau) : [];
      })(),
      (async (): Promise<EntreeDuFil[]> => {
        const lecteur = await lecteurDuMur(base, adresse);
        return lecteur ? annoncesDuFil(base, lecteur, annee, maintenant, fuseau) : [];
      })()
    ]);
    const entrees = [...publications, ...annonces].sort((a, b) => b.quand.localeCompare(a.quand));
    const auteurs = await nomsDesAuteurs(base, entrees.map((e) => e.auteur));
    // L'heure et le fuseau du centre : l'écran situe « aujourd'hui », et l'heure d'un courrier, sans emprunter le fuseau de l'appareil.
    return NextResponse.json({ personne, entrees, auteurs, maintenant: heureMuraleDuCentre(maintenant, fuseau), fuseau }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    logger.error('Accueil : le fil ne s’est pas lu', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
