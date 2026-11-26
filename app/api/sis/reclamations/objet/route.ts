import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { noter } from '@/lib/sis/evenements';
import { lireLeTexte } from '@/lib/fils/regles';
import { conseilDeLObjet, NATURES_DE_RECLAMATION, objetDeLEleve, reclamationOuverte, SANS_JOUR, type NatureDeReclamation } from '@/lib/sis/reclamations';
import { aviser, lecteurDe } from '@/lib/sis/reclamations-route';
import { aviserDuMessage } from '@/lib/fils/avis';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { gardeDe } from '@/lib/sis/garde';
import { accesA } from '@/lib/sis/rbac';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { origineDe } from '@/lib/lms/origine';

/**
 * **Réclamer, depuis l'objet** (chantier 0.23, lot 3) — l'élève, sur une
 * absence (`nature=absence`, la séance) ou une note (`nature=note`, le
 * devoir) à lui.
 *
 * GET — la réclamation ouverte, s'il y en a une, et s'il peut écrire : tant
 * que le conseil n'est pas venu (plan § 5). POST `{ texte, reponseA? }` — l'ouvre, ou
 * s'y ajoute. PATCH — corriger ou masquer son message.
 */
const introuvable = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

/** Qui lit une réclamation : l'élève qui la porte, et qui consulte les réclamations (0.23.1). */
const lisentLaReclamation = (eleve: string | null) =>
  lisentPar(async (a) => a === eleve?.toLowerCase() || !!accesA((await gardeDe(a)).session.ecrans, 'reclamations', 'consulter'));


async function charger(request: NextRequest) {
  const r = await lecteurDe(request);
  if ('reponse' in r) return r;
  const { lecteur } = r;
  if (!lecteur.eleveId) return { reponse: introuvable() };
  const p = request.nextUrl.searchParams;
  const nature = p.get('nature') as NatureDeReclamation;
  const objetId = p.get('objet') ?? '';
  if (!NATURES_DE_RECLAMATION.includes(nature) || !objetId) return { reponse: introuvable() };
  const objet = await objetDeLEleve(lecteur.base, nature, objetId, lecteur.eleveId);
  if (!objet) return { reponse: introuvable() };
  const fil = await leFil(lecteur.base, nature, objetId, 'reclamation', lecteur.eleveId);
  const conseil = await conseilDeLObjet(lecteur.base, objet);
  const ecrire = !!fil || reclamationOuverte(conseil, lecteur.aujourdhui);
  return { lecteur, objet, fil, conseil, ecrire, eleveId: lecteur.eleveId };
}

export async function GET(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    const { lecteur, objet, fil, conseil, ecrire } = c;
    const messages = await lesMessages(lecteur.base, fil?.id ?? null, { qui: lecteur.garde.adresse, moderateur: false, ecrire }, lecteur.fuseau);
    const lisent = lisentLaReclamation(lecteur.garde.adresse);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(lecteur.base, { frappe, ecrivain: lecteur.garde.adresse, participants: messages.map((m) => m.auteur), lisent }) });
    return NextResponse.json({
      messages,
      citations: await nomsDesCitations(lecteur.base, messages.map((m) => m.texte), lisent),
      ecrire,
      reclamation: { id: fil?.id ?? null, etat: fil ? 'ouverte' : null, libelle: objet.libelle, conseil: conseil && conseil.jour !== SANS_JOUR ? conseil.jour : null }
    });
  } catch (error) {
    logger.error('SIS : la réclamation ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    const { lecteur, objet, ecrire: peut, eleveId } = c;
    if (!peut) return NextResponse.json({ error: 'apres_le_conseil' }, { status: 409 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    // Au premier message, la réclamation s'ouvre : le journal le note (0.23.2).
    const existait = await leFil(lecteur.base, objet.nature, objet.objetId, 'reclamation', eleveId);
    const fil = await ouvrirLeFil(lecteur.base, objet.nature, objet.objetId, 'reclamation', eleveId);
    if (!existait) {
      await noter(lecteur.base, { sorte: 'reclamation', acteur: lecteur.garde.adresse, objet: 'personne', objetId: eleveId, donnees: { geste: 'ouverte', nature: objet.nature, libelle: objet.libelle } });
    }
    const { id, reponduA } = await ecrire(lecteur.base, fil.id, lecteur.garde.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: lecteur.garde.adresse, role: lecteur.role, genre: 'ecriture', objet: 'reclamation', objetId: fil.id, detail: `${objet.nature} ${objet.objetId}` });
    await aviser(request, lecteur, { filId: fil.id, versEleve: null, libelle: objet.libelle, texte: lu.texte });
    // Après l'avis à la scolarité : la cadence d'une heure n'en fait pas un second.
    await aviserDuMessage({ base: lecteur.base, creds: await getStalwartCredentials(request), filId: fil.id, ecrivain: lecteur.garde.adresse, de: objet.libelle, lien: `${origineDe(request)}/sis/reclamations`, reponduA, cites: await adressesCitees(lecteur.base, lu.texte, lisentLaReclamation(lecteur.garde.adresse)) });
    return NextResponse.json({ id, reclamation: fil.id }, { status: 201 });
  } catch (error) {
    logger.error('SIS : la réclamation ne s’écrit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    const { lecteur, fil } = c;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
    if (!fil || !messageId) return introuvable();
    let resultat;
    if (corps.masquer === true) resultat = await masquer(lecteur.base, fil.id, messageId, lecteur.garde.adresse, false);
    else {
      const lu = lireLeTexte(corps.texte);
      if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
      resultat = await corriger(lecteur.base, fil.id, messageId, lecteur.garde.adresse, lu.texte);
    }
    if (resultat === 'introuvable') return introuvable();
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await tracer({ sujet: lecteur.garde.adresse, role: lecteur.role, genre: 'ecriture', objet: 'reclamation', objetId: fil.id, detail: `${corps.masquer === true ? 'masque' : 'corrige'} ${messageId}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('SIS : la réclamation ne se corrige pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
