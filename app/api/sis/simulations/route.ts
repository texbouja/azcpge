/**
 * GET /api/sis/simulations?niveau=&semaine= — **le calendrier des
 * simulations d'un niveau** (chantier 0.33) : les cartes des enseignants, et
 * le programme de la semaine demandée (par défaut, la suivante), avec son
 * échéance — le samedi 14 h qui la précède.
 */
import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { colleursDesMatieres, matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { colloscopeDuNiveau, comptesParEleve, comptesParMatiere, echeanceDuProgramme, elevesDuNiveau, lesCartes, leProgramme } from '@/lib/sis/simulations';
import { contexteDesSimulations, echecDesSimulations } from '@/lib/sis/simulations-route';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const p = request.nextUrl.searchParams;
    const { base, annee, aujourdhui, mural, niveaux, niveau } = await contexteDesSimulations(p.get('niveau'));
    const demandee = p.get('semaine') ?? '';
    const semaine = JOUR.test(demandee) ? lundiDe(demandee) : jourDecale(lundiDe(aujourdhui), 7);
    const peutEcrire = verdict.garde.ecrit('colloscope');
    if (!niveau) return NextResponse.json({ annee, aujourdhui, maintenant: mural, niveaux, niveau: null, semaine, echeance: echeanceDuProgramme(semaine), cartes: [], programme: [], eleves: [], parMatiere: {}, peutEcrire, choix: null });

    const colloscopeId = await colloscopeDuNiveau(base, annee, niveau);
    // Le compte par matière s'arrête à la semaine en cours, quelle que soit celle regardée (0.33.2).
    const [cartes, programme, eleves, comptes, parMatiere] = colloscopeId
      ? await Promise.all([lesCartes(base, colloscopeId), leProgramme(base, colloscopeId, semaine), elevesDuNiveau(base, annee, niveau), comptesParEleve(base, colloscopeId), comptesParMatiere(base, colloscopeId, lundiDe(aujourdhui))])
      : [[], [], await elevesDuNiveau(base, annee, niveau), {}, {}];
    const choix = peutEcrire
      ? await matieresDeColle(base, annee).then(async (m) => ({ matieres: m, enseignants: await colleursDesMatieres(base, new Set(m.map((x) => x.id))) }))
      : null;
    return NextResponse.json({
      annee,
      aujourdhui,
      maintenant: mural,
      niveaux,
      niveau,
      semaine,
      echeance: echeanceDuProgramme(semaine),
      cartes,
      programme,
      eleves: eleves.map((e) => ({ ...e, simulations: (comptes as Record<string, number>)[e.id] ?? 0 })),
      parMatiere,
      peutEcrire,
      choix
    });
  } catch (error) {
    return echecDesSimulations(error);
  }
}
