/**
 * **Les demandes et les lettres** (chantier 0.97, lots 3 à 5).
 *
 * GET : ce que le compte voit — la direction et la scolarité toutes,
 * l'enseignant les siennes, l'élève les siennes —, et de quoi demander.
 * POST `{ eleveId?, enseignantId, organismeId, precision?, dateLimite? }` :
 * la direction demande pour un élève de deuxième année ; l'élève, pour lui.
 * PATCH `{ action: 'clore', ids }` : la direction clôt d'un geste les
 * demandes en cours qu'elle désigne (Sadik, 20 déc.).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import {
  clore,
  demandesDuRegard,
  demanderParLaDirection,
  demanderParLEleve,
  elevesDeDeuxiemeAnnee,
  enseignantsPourLEleve,
  jourOuRien,
  modelesPourLEnseignant,
  regardDuCompte,
  sesEnseignants
} from '@/lib/sis/recommandations-lettres';
import { enseignantsDuCentre, listeDesOrganismes } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, idOuRien, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';
import { and, eq } from 'drizzle-orm';
import { inscriptions } from '@/db/schema';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    const demandes = await demandesDuRegard(base, r);
    const organismes = (await listeDesOrganismes(base)).map(({ id, nom }) => ({ id, nom }));
    if (r.vue === 'direction') {
      return NextResponse.json({ ...r, demandes, organismes, eleves: await elevesDeDeuxiemeAnnee(base, r.annee), enseignants: await enseignantsDuCentre(base) });
    }
    if (r.vue === 'eleve' && r.moi) {
      const deuxieme = (
        await base.select({ id: inscriptions.id }).from(inscriptions).where(and(eq(inscriptions.personneId, r.moi), eq(inscriptions.annee, r.annee), eq(inscriptions.anneeDeCycle, 2))).limit(1)
      ).length > 0;
      const { siens, passes } = await sesEnseignants(base, r.moi, r.annee);
      return NextResponse.json({ ...r, demandes, deuxiemeAnnee: deuxieme, organismes, enseignants: deuxieme ? enseignantsPourLEleve(await enseignantsDuCentre(base), siens, passes) : [] });
    }
    if (r.vue === 'enseignant' && r.moi) return NextResponse.json({ ...r, demandes, modeles: await modelesPourLEnseignant(base, r.moi) });
    return NextResponse.json({ ...r, demandes });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    const enseignantId = idOuRien(corps.enseignantId);
    const organismeId = idOuRien(corps.organismeId);
    const eleveId = r.vue === 'direction' ? idOuRien(corps.eleveId) : r.vue === 'eleve' ? r.moi : null;
    if ((r.vue !== 'direction' && r.vue !== 'eleve') || !eleveId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (!enseignantId || !organismeId) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
    const demande = { eleveId, enseignantId, organismeId, precision: texte(corps.precision, 200) || null, dateLimite: jourOuRien(corps.dateLimite) };
    const resultat =
      r.vue === 'direction'
        ? await demanderParLaDirection(base, garde.adresse.split('@')[1] ?? '', r.annee, demande, garde.adresse)
        : { id: await demanderParLEleve(base, r.annee, demande, garde.adresse), refus: null };
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation', objetId: resultat.id, detail: `demandée (${r.vue})` });
    return NextResponse.json(resultat, { status: 201 });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function PATCH(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    if (r.vue !== 'direction') return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const ids = Array.isArray(corps.ids) ? corps.ids.map(idOuRien).filter((x): x is string => !!x).slice(0, 1000) : [];
    if (corps.action !== 'clore' || !ids.length) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
    const closes = await clore(base, ids);
    for (const id of closes) await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation', objetId: id, detail: 'clore' });
    return NextResponse.json({ closes: closes.length });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
