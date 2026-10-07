import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { coursDeColleDuProfesseur, leProgrammeDeLaSemaine, lireLeProgramme, programmeFige, publierLeProgramme, semaineSuivante } from '@/lib/lms/programme-de-colle';
import { lundiDe } from '@/lib/sis/colles-dates';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';
import { avisDuProgramme } from '@/lib/lms/programme-avis';
import { logger } from '@/lib/logger';

/**
 * GET / PUT /api/lms/colles/programme — **le programme de colle de la
 * semaine** (0.28), au professeur de la matière dans la classe, et à lui
 * seul : pour tout autre, il n'existe pas (404). Les colleurs le lisent par
 * la planche, les élèves par *Mes colles*.
 *
 * Publié, il se fige le lundi 0 h de sa semaine (0.10.6) : `fige` le dit à
 * l'écran, et le PUT le refuse (409).
 */
async function leProfesseur(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const personneId = await personneParAdresse(acteur.base, acteur.adresse);
  const cours = personneId ? await coursDeColleDuProfesseur(acteur.base, personneId, acteur.anneeCourante) : [];
  return { acteur, cours, garde: verdict.garde } as const;
}

export async function GET(request: NextRequest) {
  try {
    const p = await leProfesseur(request);
    if ('reponse' in p) return p.reponse;
    const { acteur, cours } = p;
    const q = request.nextUrl.searchParams;
    const aujourdhui = acteur.maintenant.slice(0, 10);
    const demandee = q.get('semaine');
    const semaine = demandee && /^\d{4}-\d{2}-\d{2}$/.test(demandee) ? lundiDe(demandee) : semaineSuivante(aujourdhui);
    const choisi = cours.find((c) => c.classeId === q.get('classe') && c.matiereId === q.get('matiere')) ?? cours[0];
    if (!choisi) return NextResponse.json({ aujourdhui, semaine, cours, programme: null });
    if (q.get('classe') && (choisi.classeId !== q.get('classe') || choisi.matiereId !== q.get('matiere'))) {
      return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    }
    const programme = await leProgrammeDeLaSemaine(acteur.base, choisi.classeId, choisi.matiereId, semaine);
    return NextResponse.json({
      aujourdhui,
      semaine,
      cours,
      classeId: choisi.classeId,
      matiereId: choisi.matiereId,
      fige: programmeFige(semaine, aujourdhui, !!programme),
      // Les instants partent en heures murales du centre : l'écran n'a pas de fuseau.
      programme: programme && {
        notions: programme.notions,
        mode: programme.mode,
        details: programme.details,
        publieLe: heureMuraleDuCentre(new Date(programme.publieLe), acteur.fuseau),
        modifieLe: programme.modifieLe && heureMuraleDuCentre(new Date(programme.modifieLe), acteur.fuseau)
      }
    });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeProgramme(corps);
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: [lu.champ] }, { status: 400 });
    const p = await leProfesseur(request);
    if ('reponse' in p) return p.reponse;
    const { acteur, cours, garde } = p;
    const leCours = cours.find((c) => c.classeId === lu.programme.classeId && c.matiereId === lu.programme.matiereId);
    if (!leCours) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const avant = await leProgrammeDeLaSemaine(acteur.base, leCours.classeId, leCours.matiereId, lu.programme.semaine);
    if (programmeFige(lu.programme.semaine, acteur.maintenant.slice(0, 10), !!avant)) {
      return NextResponse.json({ error: 'programme_fige' }, { status: 409 });
    }
    const { premiere } = await publierLeProgramme(acteur.base, lu.programme, acteur.adresse);
    await tracer({
      sujet: acteur.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'programme_de_colle',
      objetId: `${leCours.classeId}|${leCours.matiereId}|${lu.programme.semaine}`,
      detail: premiere ? 'publié' : 'modifié'
    });
    // Un avis qui ne part pas ne défait pas la publication : il se consigne.
    const avis = await avisDuProgramme(acteur, acteur.adresse, leCours, lu.programme, premiere).catch((error) => {
      logger.warn('LMS : l’avis du programme de colle n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
      return null;
    });
    return NextResponse.json({ ok: true, premiere, avis });
  } catch (error) {
    return echec(error);
  }
}
