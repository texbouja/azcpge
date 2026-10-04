/**
 * GET /api/sis/taches?vue=jour|semaine&du=<jour> — **Mes tâches** (0.29) :
 * les tâches dues de la personne qui demande, à cet instant, et ses tâches à
 * elle. Toujours **la personne qui demande** : aucun identifiant ne se lit
 * dans la requête.
 *
 * Les tâches dues se lisent par les mêmes fonctions que les rappels
 * (`lib/taches-dues/`) : la liste ne contredit jamais un courrier. Elles ne
 * se gardent nulle part — un appel fait au SIS ou un cahier écrit au LMS
 * quitte la liste à la lecture suivante.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis, clientSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { seancesSansAppel } from '@/lib/taches-dues/appel';
import { seancesDuCahier } from '@/lib/taches-dues/cahier';
import { collesAPlancher } from '@/lib/taches-dues/planches';
import { rapportsACompleter } from '@/lib/taches-dues/rapports';
import { coursDuProgramme } from '@/lib/taches-dues/programme';
import { JOURS_DE_RETARD, dansLaVue, tachesDues, type Vue } from '@/lib/taches-dues/liste';
import { REGLAGES, apresLaMiseEnService } from '@/lib/taches-dues/reglages';
import { eq } from 'drizzle-orm';
import { personnes } from '@/db/schema';
import { tachesDeLaVue } from '@/lib/sis/taches-personnelles';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'taches', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const vue: Vue = p.get('vue') === 'semaine' ? 'semaine' : 'jour';
  const demande = p.get('du')?.trim() ?? '';

  try {
    const base = baseSis();
    const { fuseau, miseEnService } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const aujourdhui = jourDuCentre(maintenant, fuseau);
    const du = JOUR.test(demande) ? demande : aujourdhui;
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ aujourdhui, vue, du, taches: [], personnelles: [], peutEcrire: false });

    // Tout ce qui peut attendre à cet instant : sept jours de retard, et les
    // planches de demain. Le responsable borne déjà à la personne : un compte
    // de démonstration lit la démonstration, un compte réel n'y tient rien.
    const sql = clientSis();
    // Rien d'antérieur à la mise en service (0107), sauf pour la
    // démonstration : elle doit toujours avoir de quoi montrer.
    const [moi] = await base.select({ demonstration: personnes.demonstration }).from(personnes).where(eq(personnes.id, personneId)).limit(1);
    const lancement = moi?.demonstration ? null : miseEnService;
    const bornes = {
      depuis: apresLaMiseEnService(`${jourDecale(aujourdhui, -(JOURS_DE_RETARD + 1))} 00:00:00`, lancement),
      jusqua: `${jourDecale(aujourdhui, 2)} 00:00:00`,
      responsable: personneId,
      avecDemonstration: true
    };
    const semaine = lundiDe(aujourdhui);
    const suivante = semaineSuivante(aujourdhui);
    const [appels, cahier, planches, courante, precedente, programme, personnelles] = await Promise.all([
      seancesSansAppel(sql, bornes),
      seancesDuCahier(sql, bornes),
      collesAPlancher(sql, bornes),
      rapportsACompleter(sql, { semaine, responsable: personneId, avecDemonstration: true }),
      rapportsACompleter(sql, { semaine: jourDecale(semaine, -7), responsable: personneId, avecDemonstration: true }),
      coursDuProgramme(sql, { semaine: suivante, annee: anneeScolaire(suivante), responsable: personneId, avecDemonstration: true }),
      tachesDeLaVue(base, personneId, vue, du, aujourdhui, maintenant)
    ]);

    const taches = tachesDues(
      {
        appels,
        cahier,
        planches,
        rapports: [...courante.map((r) => ({ ...r, semaine })), ...precedente.map((r) => ({ ...r, semaine: jourDecale(semaine, -7) }))].filter(
          (r) => !lancement || jourDecale(r.semaine, 7) > lancement
        ),
        programme
      },
      { maintenant, fuseau, reglages: REGLAGES }
    );

    return NextResponse.json({
      aujourdhui,
      vue,
      du,
      taches: taches.filter((t) => dansLaVue(t, vue, du, aujourdhui)),
      personnelles,
      peutEcrire: verdict.garde.ecrit('taches')
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les tâches ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
