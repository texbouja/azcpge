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
import { eq } from 'drizzle-orm';
import { baseSis, clientSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration, miseEnServiceDeLaPersonne } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { seancesDeLAppel } from '@/lib/taches-dues/appel';
import { seancesDuCahier } from '@/lib/taches-dues/cahier';
import { collesAPlancher } from '@/lib/taches-dues/planches';
import { epreuvesDActivite } from '@/lib/taches-dues/activites';
import { rapportsDeLaSemaine } from '@/lib/taches-dues/rapports';
import { coursDuProgramme } from '@/lib/taches-dues/programme';
import { programmesDesSimulations, simulationsDeLaPersonne } from '@/lib/taches-dues/simulations';
import { JOURS_DE_RETARD, bornesDeLaVue, dansLaVue, tachesDesReclamations, tachesDesRecommandations, tachesDesSujetsProposes, tachesDues, type Vue } from '@/lib/taches-dues/liste';
import { lettresEnCours } from '@/lib/sis/recommandations-lettres';
import { ECRAN_DES_RECOMMANDATIONS } from '@/lib/sis/recommandations-ecran';
import { lmsSujetsProposes } from '@/db/schema';
import { dossierDuSujet } from '@/lib/lms/sujets-proposes';
import { lesReclamations } from '@/lib/sis/reclamations';
import { REGLAGES, apresLaMiseEnService } from '@/lib/taches-dues/reglages';
import { statutPersonnel, tachesDeLaVue } from '@/lib/sis/taches-personnelles';
import { collesDeLEleve } from '@/lib/lms/colles';
import { tachesDesColles } from '@/lib/taches-dues/colles-de-l-eleve';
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
    // Les réclamations ouvertes, à qui les traite (0.23.2) — fiche ou non.
    const reclamations = verdict.garde.peut('reclamations', 'traiter')
      ? tachesDesReclamations((await lesReclamations(base, { annee: anneeScolaire(aujourdhui) })).filter((r) => r.etat === 'ouverte'), fuseau)
      : [];
    // Les sujets proposés, à qui les valide (0.64.1) — sisadmin@, qui n'a pas de fiche.
    if (verdict.garde.peut('lms', 'valider_les_sujets')) {
      const enAttente = await base.select().from(lmsSujetsProposes).where(eq(lmsSujetsProposes.etat, 'en_attente'));
      reclamations.push(...tachesDesSujetsProposes(enAttente.map((p) => ({ ...p, intitule: dossierDuSujet(p) })), fuseau));
    }
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ aujourdhui, vue, du, taches: reclamations.filter((t) => dansLaVue(t, vue, du, aujourdhui)), personnelles: [], peutEcrire: false });

    // Tout ce qui peut attendre à cet instant — sept jours de retard, les
    // planches de demain — et tous les jours de la vue, pour ce qui y est à
    // venir ou terminé. Le responsable borne déjà à la personne.
    const sql = clientSis();
    // Rien d'antérieur à la mise en service (0107) — celle de la personne, si elle est venue après.
    const lancement = await miseEnServiceDeLaPersonne(base, personneId, miseEnService);
    const vueBornee = bornesDeLaVue(vue, du);
    const premier = [jourDecale(aujourdhui, -(JOURS_DE_RETARD + 1)), vueBornee.debut].sort()[0];
    const dernier = [jourDecale(aujourdhui, 2), vueBornee.fin].sort()[1];
    const bornes = {
      depuis: apresLaMiseEnService(`${premier} 00:00:00`, lancement),
      jusqua: `${dernier} 00:00:00`,
      responsable: personneId
    };
    const semaine = lundiDe(aujourdhui);
    const suivante = semaineSuivante(aujourdhui);
    // Les rapports : la semaine courante, la précédente, et celle de la vue.
    const semaines = [...new Set([semaine, jourDecale(semaine, -7), lundiDe(vueBornee.debut)])].filter((s) => !lancement || jourDecale(s, 7) > lancement);
    // Le programme des simulations (0.33) : à qui l'écrit, le superstaff.
    const programmeur = verdict.garde.ecrit('colloscope');
    // Les colles de l'élève (0.29.3) : celles de la vue, lues comme son écran *Colles* les lit.
    const eleve = verdict.garde.peut('mes_colles', 'consulter');
    const [appels, cahier, planches, rapports, programme, personnelles, simulations, programmesDeSimulation, colles, activites] = await Promise.all([
      seancesDeLAppel(sql, bornes),
      seancesDuCahier(sql, bornes),
      collesAPlancher(sql, bornes),
      Promise.all(
        semaines.map(async (s) =>
          (await rapportsDeLaSemaine(sql, { semaine: s, responsable: personneId })).map((r) => ({ ...r, semaine: s }))
        )
      ),
      coursDuProgramme(sql, { semaine: suivante, annee: anneeScolaire(suivante), responsable: personneId }),
      tachesDeLaVue(base, personneId, vue, du, aujourdhui, maintenant),
      simulationsDeLaPersonne(sql, { depuis: bornes.depuis, jusqua: bornes.jusqua, personne: personneId }),
      programmeur ? programmesDesSimulations(sql, { annee: anneeScolaire(suivante), semaine: suivante }) : Promise.resolve([]),
      eleve ? collesDeLEleve(base, personneId, vueBornee.debut, vueBornee.fin) : Promise.resolve([]),
      // Les documents de ses épreuves d'activité (15 nov. 2026).
      epreuvesDActivite(sql, { depuis: bornes.depuis, jusqua: bornes.jusqua, responsable: personneId })
    ]);

    const taches = tachesDues({ appels, cahier, planches, rapports: rapports.flat(), programme, simulations, programmesDeSimulation, activites }, { maintenant, fuseau, reglages: REGLAGES });
    const mur = heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ');
    taches.push(...tachesDesColles(colles, mur));
    // Les lettres de recommandation à répondre et à écrire (0.97, lot 6).
    if (verdict.garde.peut(ECRAN_DES_RECOMMANDATIONS, 'repondre')) taches.push(...tachesDesRecommandations(await lettresEnCours(base, personneId), { fuseau, aujourdhui }));

    return NextResponse.json({
      aujourdhui,
      vue,
      du,
      taches: [...reclamations, ...taches].filter((t) => dansLaVue(t, vue, du, aujourdhui)),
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
