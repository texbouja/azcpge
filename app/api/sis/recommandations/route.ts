/**
 * **Les recommandations** (chantier 0.97, lot 2).
 *
 * GET : la bibliothèque des modèles, les organismes, les enseignants qu'un
 * modèle peut viser, le nom du centre.
 * PUT `{ nomDuCentre }` : le nom que le champ `[Nom de l’établissement]`
 * prend — la direction.
 */
import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { CLE_NOM_DU_CENTRE, lireLaConfiguration } from '@/lib/sis/configuration';
import { enseignantsDuCentre, listeDesModeles, listeDesOrganismes } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  try {
    const base = baseSis();
    const domaine = garde.adresse.split('@')[1] ?? '';
    const [configuration, modeles, organismes, enseignants] = await Promise.all([
      lireLaConfiguration(base),
      listeDesModeles(base, domaine),
      listeDesOrganismes(base),
      enseignantsDuCentre(base)
    ]);
    return NextResponse.json({ peutEcrire: garde.ecrit(ECRAN), nomDuCentre: configuration.nomDuCentre, modeles, organismes, enseignants });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const valeur = texte(corps.nomDuCentre, 160);
  try {
    await baseSis()
      .insert(parametres)
      .values({ cle: CLE_NOM_DU_CENTRE, valeur, modifiePar: garde.adresse })
      .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: garde.adresse, modifieLe: sql`now()` } });
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'parametre', objetId: CLE_NOM_DU_CENTRE, detail: valeur || '—' });
    return NextResponse.json({ nomDuCentre: valeur || null });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
