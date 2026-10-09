import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { colleEtEleve, collesDeLEleve, collesDuColleur } from '@/lib/lms/colles';
import { echec } from '@/lib/lms/reponses';
import { acteurDe } from '@/lib/lms/acces';
import { partagerLesCollesALaDirection } from '@/lib/lms/publication';

/**
 * GET /api/lms/colles?du=<lundi>&nature=colle|simulation — **Mes colles**
 * (0.22, lot 6), et **Mes simulations** du colleur (0.33) : pour le
 * colleur, la semaine demandée (celle du jour du centre par défaut), groupes
 * et élèves ; pour l'élève, ses colles de la semaine en cours — la copie de
 * ce que *Colles* du SIS lui montre (0.22.2, lot 1). Qui n'a de colle
 * d'aucun côté ne trouve rien (404).
 */
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    const cotes = await colleEtEleve(base, personneId, anneeScolaire(aujourdhui));
    // *Mes simulations* (0.33) : celles que le colleur tient, et rien de l'élève.
    const simulations = request.nextUrl.searchParams.get('nature') === 'simulation';
    if (simulations ? !cotes.simulations : !cotes.colleur && !cotes.eleve) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const demande = request.nextUrl.searchParams.get('du');
    // **Le rattrapage du partage à la direction** (0.22.2, lot 7) : seul le
    // colleur a les droits sur son dossier, l'administration n'y entre plus.
    // Un énoncé déposé avant ce lot restait illisible à la direction tant
    // que son colleur ne rouvrait pas l'évaluation ; ouvrir *Mes colles*
    // suffit désormais. Sans attendre : l'écran n'en dépend pas.
    if (cotes.colleur && !demande) {
      void acteurDe(request, verdict.garde)
        .then((acteur) => (acteur ? partagerLesCollesALaDirection(acteur) : undefined))
        .catch(() => undefined);
    }
    const lundi = lundiDe(demande && JOUR.test(demande) ? demande : aujourdhui);
    return NextResponse.json({
      aujourdhui,
      lundi,
      colleur: (simulations ? cotes.simulations : cotes.colleur) ? await collesDuColleur(base, personneId, lundi, jourDecale(lundi, 7), [simulations ? 'simulation' : 'colle']) : null,
      eleve: cotes.eleve && !simulations ? await collesDeLEleve(base, personneId, lundiDe(aujourdhui), jourDecale(lundiDe(aujourdhui), 7)) : null
    });
  } catch (error) {
    return echec(error);
  }
}
