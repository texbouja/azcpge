import { chezLesAuteurs } from '@/lib/taches/chez-les-auteurs';
import { corbeille } from '@/lib/taches/corbeille';
import { partages } from '@/lib/taches/partages';
import { rangerAPart } from '@/lib/taches/ranger-a-part';
import { correctifsDesGroupes, emploisDuTemps, republierLesCalendriers } from '@/lib/taches/calendriers';
import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import postgres from 'postgres';
import { identiteDuSocle, stalwartInterne } from '@/lib/identite/mode';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { alignerLesPlafonds } from '@/lib/taches/plafonds';
import { purgerLesAvis } from '@/lib/taches/purger-les-avis';
import { notifierLeRetard } from '@/lib/taches/notifier-le-retard';
import { reconcilier } from '@/lib/identite/copie-des-roles';
import { battre } from '@/lib/horloge/battre';
import { overleafACreer, overleafCree } from '@/lib/taches/overleaf-eleves';
import { programmesDansFichiers } from '@/lib/taches/programmes-dans-fichiers';
import { temoignagesDansFichiers } from '@/lib/taches/temoignages-dans-fichiers';
import { lireDansFiles } from '@/lib/taches/lire-dans-files';
import { sujetsDansFichiers } from '@/lib/taches/sujets-dans-fichiers';
import { poserDansFiles } from '@/lib/taches/poser-dans-files';
import { joindreAuMur } from '@/lib/taches/joindre-au-mur';
import { tipeDossiers } from '@/lib/taches/tipe-dossiers';

/**
 * POST /api/taches/<tache>[?pour-de-vrai=1] — **les tâches du socle**
 * (chantier 0.15, lot 7 ; plan § 7.3, voie 3).
 *
 * Une tâche sans personne derrière agit au nom d'un compte du centre
 * (`TACHES_COMPTE`, `sisadmin@`), par un jeton que le socle se signe : aucun
 * mot de passe dans un script. Le cron ne fait que frapper à la porte.
 *
 * Deux verrous, chacun suffisant à lui seul pour l'extérieur :
 * - **la machine seule** : nginx pose toujours `X-Real-IP` ; une requête qui
 *   le porte est venue du dehors ;
 * - **le secret des tâches** (`TACHES_SECRET`), en en-tête.
 *
 * La route ne déclenche que des tâches nommées : même dérobé, le secret ne
 * donne aucun pouvoir de `sisadmin@` au-delà de ces tâches.
 *
 * Plus aucun rappel par courrier (0.29.2) : *Mes tâches* les tient.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TACHES: Record<string, (ctx: ContexteDeTache) => Promise<number>> = {
  // Toutes les cinq minutes : ce que l'agenda du SIS dit échu (0.10.6).
  'horloge': battre,
  // Les deux suivantes passent par l'horloge ; appelables ici à la main.
  'plafonds': alignerLesPlafonds,
  'roles': (ctx) => reconcilier(ctx.journal, ctx.pourDeVrai),
  // Ponctuelle, avant le lancement du 5 oct. 2026 : les courriels des essais.
  'purger-les-avis': purgerLesAvis,
  // Ponctuelle (0.04.8) : notifier les élèves de ce qui a paru avant que la notification existe.
  'notifier-le-retard': notifierLeRetard,
  // Overleaf pour les élèves (0.07.1, lot 4) : la machine crée le compte, le socle écrit.
  'overleaf-a-creer': overleafACreer,
  'overleaf-cree': overleafCree,
  // Les programmes officiels dans Files (0.38) : chaque nuit, et après une recopie du corpus.
  'programmes-dans-fichiers': programmesDansFichiers,
  // Les témoignages des oraux dans Files (0.39) : chaque nuit, et après un ajout au recueil.
  'temoignages-dans-fichiers': temoignagesDansFichiers,
  // Un fichier de Files, rendu au journal, en lecture seule (0.63) : relire le contenu avant d'y toucher.
  'lire-dans-files': lireDansFiles,
  // Les sujets de concours (0.64) : la racine dans Files, son partage ; chaque nuit.
  'sujets-dans-fichiers': sujetsDansFichiers,
  // Un fichier posé sous la racine des sujets de concours (0.64) : ce que sisadmin@ publie, de la machine.
  'poser-dans-files': poserDansFiles,
  'joindre-au-mur': joindreAuMur,
  // Les dossiers TIPE des élèves (0.90) : chaque nuit, par l'horloge ; à la main ici.
  'tipe-dossiers': tipeDossiers,
  // Les calendriers de classe (0.03.7) : republiés ; chaque nuit, par l'horloge.
  'calendriers': republierLesCalendriers,
  // Les calendriers de chacun (0.03.8) : un correctif par groupe chez diffuseur@.
  'correctifs': correctifsDesGroupes,
  'emplois-du-temps': emploisDuTemps,
  // Le relevé des partages du Drive du centre (0.42, lots 5 et 6) : il lit, il n'écrit rien.
  'partages': partages,
  // Ponctuelle (0.42) : un nœud qu'aucune règle n'explique, rangé à part, sans partage.
  'ranger-a-part': rangerAPart,
  // La corbeille des publications, au terme de ses trente jours (0.42, lot 8).
  'corbeille': corbeille,
  // Ponctuelle (0.42, lot 10.5) : chaque publication de cours copiée chez son auteur, vérifiée ; l'original reste.
  'chez-les-auteurs': chezLesAuteurs,
};

function secretValide(recu: string | null): boolean {
  const attendu = process.env.TACHES_SECRET ?? '';
  if (!attendu || !recu) return false;
  const a = Buffer.from(recu);
  const b = Buffer.from(attendu);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ tache: string }> }) {
  const { tache } = await params;
  const executer = TACHES[tache];
  const compte = process.env.TACHES_COMPTE?.trim();
  if (!identiteDuSocle() || !executer || !compte) return new NextResponse(null, { status: 404 });
  if (request.headers.get('x-real-ip') || !secretValide(request.headers.get('x-tache-secret'))) {
    return new NextResponse(null, { status: 404 });
  }

  const lignes: string[] = [];
  const sql = postgres(process.env.SIS_DATABASE_URL ?? '', { prepare: false, max: 1 });
  try {
    const { jeton } = await jetonAuNomDe(compte, `tache:${tache}`);
    const partis = await executer({
      sql,
      creds: { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true },
      pourDeVrai: request.nextUrl.searchParams.get('pour-de-vrai') === '1',
      journal: (l) => lignes.push(l),
      parametres: request.nextUrl.searchParams,
      corps: request.body ? await request.arrayBuffer() : null,
    });
    return new NextResponse(`${lignes.join('\n')}\n`, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-partis': String(partis) } });
  } catch (erreur) {
    lignes.push(`✗ ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    return new NextResponse(`${lignes.join('\n')}\n`, { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  } finally {
    await sql.end({ timeout: 5 });
  }
}
