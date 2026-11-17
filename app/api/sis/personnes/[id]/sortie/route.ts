/**
 * **La sortie d'un élève** (chantier 0.02.10).
 *
 * `GET` rend le bilan : le cas (bulletin ou non) et ce que le geste emporte.
 * `POST { date, motif }` fait le geste — à la direction seule (`superStaff`,
 * `admin`), « volontairement, avec l'avertissement adéquat » (Sadik) : la
 * fenêtre a montré le bilan avant.
 *
 * Sans bulletin, l'élève est retiré de la base : son compte Stalwart d'abord,
 * au nom de qui fait le geste — s'il refuse, rien n'est effacé —, puis tout
 * ce qui le nomme, en une transaction. Avec bulletin, la fermeture du compte
 * est le lot 2 : refusée d'ici là, en le disant.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { bilanDeSortie, effacerLEleve, MOTIFS_DE_SORTIE, type MotifDeSortie } from '@/lib/sis/sortie';
import { CompteNonDetruit, detruireLeCompte } from '@/lib/sis/sortie-compte';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

const DE_LA_DIRECTION = new Set(['superStaff', 'admin']);

async function contexte(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  if (!verdict.garde.session.roles.some((r) => DE_LA_DIRECTION.has(r))) {
    return { reponse: NextResponse.json({ error: 'reserve_a_la_direction' }, { status: 403 }) } as const;
  }
  const base = baseSis();
  const configuration = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
  return { garde: verdict.garde, base, aujourdhui, annee: anneeScolaire(aujourdhui) } as const;
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await contexte(request);
  if ('reponse' in c) return c.reponse;
  try {
    const bilan = await bilanDeSortie(c.base, (await ctx.params).id, c.annee);
    if (!bilan || bilan.personne.statut !== 'eleve') return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json({ ...bilan, aujourdhui: c.aujourdhui });
  } catch (error) {
    logger.error('SIS : le bilan de sortie a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await contexte(request);
  if ('reponse' in c) return c.reponse;
  const { id } = await ctx.params;
  const corps = (await request.json().catch(() => ({}))) as { date?: unknown; motif?: unknown };
  const date = typeof corps.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corps.date) ? corps.date : null;
  const motif = MOTIFS_DE_SORTIE.includes(corps.motif as MotifDeSortie) ? (corps.motif as MotifDeSortie) : null;
  if (!date || date > c.aujourdhui) return NextResponse.json({ error: 'date_invalide', champs: ['date'] }, { status: 400 });
  if (!motif) return NextResponse.json({ error: 'motif_manquant', champs: ['motif'] }, { status: 400 });

  try {
    const bilan = await bilanDeSortie(c.base, id, c.annee);
    if (!bilan || bilan.personne.statut !== 'eleve') return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (bilan.bulletin) return NextResponse.json({ error: 'sortie_avec_bulletin_a_venir' }, { status: 409 });

    const creds = await getStalwartCredentials(request);
    if (!creds) return NextResponse.json({ error: 'session_requise' }, { status: 401 });
    const compte = await detruireLeCompte(creds, bilan.personne.email);
    await c.base.transaction((tx) => effacerLEleve(tx, id, bilan.personne.email));

    const { personne, donnees } = bilan;
    await tracer({
      sujet: c.garde.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'personne',
      objetId: id,
      detail: `Sortie de ${personne.prenom} ${personne.nom} (${personne.classe ?? 'sans classe'}), le ${date}, motif ${motif} — sans bulletin, retiré de la base : ${donnees.notes} note(s), ${donnees.absences} absence(s), ${donnees.colles} colle(s), ${donnees.groupes} groupe(s), compte ${compte === 'detruit' ? 'détruit' : 'absent'}`
    });
    return NextResponse.json({ ok: true, effacement: true, compte });
  } catch (error) {
    if (error instanceof CompteNonDetruit) {
      return NextResponse.json({ error: 'compte_non_detruit', detail: error.message }, { status: 502 });
    }
    logger.error('SIS : la sortie a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
