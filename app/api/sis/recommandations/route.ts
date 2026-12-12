/**
 * **Les recommandations** (chantier 0.97, lot 2).
 *
 * GET : la bibliothèque des modèles, les organismes, les enseignants qu'un
 * modèle peut viser, les établissements et leurs élèves de l'année.
 * PUT `{ etablissementId, nom }` : le nom officiel d'un établissement, celui
 * que prend `[Nom de l’établissement]` — la direction.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { etablissements } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { enseignantsDuCentre, listeDesEtablissements, listeDesModeles, listeDesOrganismes } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  try {
    const base = baseSis();
    const domaine = garde.adresse.split('@')[1] ?? '';
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    const [modeles, organismes, enseignants, etabs] = await Promise.all([
      listeDesModeles(base, domaine),
      listeDesOrganismes(base),
      enseignantsDuCentre(base),
      listeDesEtablissements(base, annee)
    ]);
    return NextResponse.json({ peutEcrire: garde.ecrit(ECRAN), annee, modeles, organismes, enseignants, ...etabs });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = texte(corps.etablissementId);
  const nom = texte(corps.nom, 160);
  if (!id || !nom) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  try {
    const r = await baseSis().update(etablissements).set({ nom }).where(eq(etablissements.id, id)).returning({ id: etablissements.id });
    if (!r.length) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'etablissement', objetId: id, detail: `renommé « ${nom} »` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
