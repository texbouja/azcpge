/**
 * GET /api/sis/taches?vue=jour|semaine&du=<jour> — **Mes tâches** (0.29) :
 * les tâches dues de la personne qui demande, à cet instant, et ses tâches à
 * elle. Toujours **la personne qui demande** : aucun identifiant ne se lit
 * dans la requête.
 *
 * Les tâches dues ne se gardent nulle part — un appel fait au SIS ou un cahier écrit au LMS se
 * lit terminé à la lecture suivante (0.29.1).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis, clientSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { seancesDeLAppel } from '@/lib/taches-dues/appel';
import { seancesDuCahier } from '@/lib/taches-dues/cahier';
import { collesAPlancher } from '@/lib/taches-dues/planches';
import { rapportsDeLaSemaine } from '@/lib/taches-dues/rapports';
import { coursDuProgramme } from '@/lib/taches-dues/programme';
import { programmesDesSimulations, simulationsDeLaPersonne } from '@/lib/taches-dues/simulations';
import { JOURS_DE_RETARD, bornesDeLaVue, dansLaVue, tachesDues, type Vue } from '@/lib/taches-dues/liste';
import { REGLAGES, apresLaMiseEnService } from '@/lib/taches-dues/reglages';
import { eq } from 'drizzle-orm';
import { personnes } from '@/db/schema';
import { statutPersonnel, tachesDeLaVue } from '@/lib/sis/taches-personnelles';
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

    // Tout ce qui peut attendre à cet instant — sept jours de retard, les
    // planches de demain — et tous les jours de la vue, pour ce qui y est à
    // venir ou terminé. Le responsable borne déjà à la personne : un compte
    // de démonstration lit la démonstration, un compte réel n'y tient rien.
    const sql = clientSis();
    // Rien d'antérieur à la mise en service (0107), sauf pour la
    // démonstration : elle doit toujours avoir de quoi montrer.
    const [moi] = await base.select({ demonstration: personnes.demonstration }).from(personnes).where(eq(personnes.id, personneId)).limit(1);
    const lancement = moi?.demonstration ? null : miseEnService;
    const vueBornee = bornesDeLaVue(vue, du);
    const premier = [jourDecale(aujourdhui, -(JOURS_DE_RETARD + 1)), vueBornee.debut].sort()[0];
    const dernier = [jourDecale(aujourdhui, 2), vueBornee.fin].sort()[1];
    const bornes = {
      depuis: apresLaMiseEnService(`${premier} 00:00:00`, lancement),
      jusqua: `${dernier} 00:00:00`,
      responsable: personneId,
      avecDemonstration: true
    };
    const semaine = lundiDe(aujourdhui);
    const suivante = semaineSuivante(aujourdhui);
    // Les rapports : la semaine courante, la précédente, et celle de la vue.
    const semaines = [...new Set([semaine, jourDecale(semaine, -7), lundiDe(vueBornee.debut)])].filter((s) => !lancement || jourDecale(s, 7) > lancement);
    // Le programme des simulations (0.33) : à qui l'écrit, le superstaff.
    const programmeur = verdict.garde.ecrit('colloscope');
    const [appels, cahier, planches, rapports, programme, personnelles, simulations, programmesDeSimulation] = await Promise.all([
      seancesDeLAppel(sql, bornes),
      seancesDuCahier(sql, bornes),
      collesAPlancher(sql, bornes),
      Promise.all(
        semaines.map(async (s) =>
          (await rapportsDeLaSemaine(sql, { semaine: s, responsable: personneId, avecDemonstration: true })).map((r) => ({ ...r, semaine: s }))
        )
      ),
      coursDuProgramme(sql, { semaine: suivante, annee: anneeScolaire(suivante), responsable: personneId, avecDemonstration: true }),
      tachesDeLaVue(base, personneId, vue, du, aujourdhui, maintenant),
      simulationsDeLaPersonne(sql, { depuis: bornes.depuis, jusqua: bornes.jusqua, personne: personneId }),
      programmeur ? programmesDesSimulations(sql, { annee: anneeScolaire(suivante), semaine: suivante }) : Promise.resolve([])
    ]);

    const taches = tachesDues({ appels, cahier, planches, rapports: rapports.flat(), programme, simulations, programmesDeSimulation }, { maintenant, fuseau, reglages: REGLAGES });
    const mur = heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ');

    return NextResponse.json({
      aujourdhui,
      vue,
      du,
      taches: taches.filter((t) => dansLaVue(t, vue, du, aujourdhui)),
      personnelles: personnelles.map((t) => ({ ...t, statut: statutPersonnel(t, mur) })),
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
