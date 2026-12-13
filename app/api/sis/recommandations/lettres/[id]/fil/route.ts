/**
 * **Le fil d'une demande de lettre** (chantier 0.97 ; Sadik, 13 déc.) —
 * l'élève et l'enseignant de la demande s'écrivent sous elle, et eux seuls
 * le lisent : un canal entre eux deux, où la direction n'entre pas. Une
 * demande réattribuée passe, avec son fil, au nouvel enseignant.
 *
 * GET — les messages ; `?citer=` — qui citer ; POST `{ texte, reponseA? }` —
 * écrire, le fil s'ouvrant au premier message ; PATCH `{ messageId, texte }`
 * — corriger ; `{ messageId, masquer: true }`.
 *
 * Qui n'est ni l'élève ni l'enseignant de la demande reçoit 404.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, recoDemandes, recoOrganismes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { origineDe } from '@/lib/lms/origine';
import { tracer } from '@/lib/sis/trace';
import { regardDuCompte } from '@/lib/sis/recommandations-lettres';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN } from '@/lib/sis/recommandations-ecran';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { aviserDuMessage } from '@/lib/fils/avis';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { echec } from '@/lib/lms/reponses';

const NATURE = 'recommandation';
const ECRAN_DU_SITE = '/sis/recommandations';
type Contexte = { params: Promise<{ id: string }> };

async function charger(request: NextRequest, id: string) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const base = baseSis();
  const r = await regardDuCompte(base, verdict.garde);
  const [d] = await base
    .select({ eleveId: recoDemandes.eleveId, enseignantId: recoDemandes.enseignantId, organisme: recoOrganismes.nom })
    .from(recoDemandes)
    .innerJoin(recoOrganismes, eq(recoOrganismes.id, recoDemandes.organismeId))
    .where(eq(recoDemandes.id, id))
    .limit(1);
  const mienne = d && r.moi && ((r.vue === 'eleve' && d.eleveId === r.moi) || (r.vue === 'enseignant' && d.enseignantId === r.moi));
  if (!d || !mienne) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;

  const qui = async (personneId: string) =>
    (await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, personneId)).limit(1))[0];
  const [moi, lui] = await Promise.all([qui(r.moi!), qui(r.vue === 'eleve' ? d.enseignantId : d.eleveId)]);
  const autre = lui?.email ?? null;
  const adresse = verdict.garde.adresse;
  // Le fil se tient à deux : l'élève et l'enseignant de la demande.
  const lus = new Set([adresse, autre].filter((a): a is string => !!a).map((a) => a.toLowerCase()));
  return {
    base,
    id,
    eleveId: d.eleveId,
    adresse,
    // L'enseignant modère le fil de sa demande, comme le colleur le sien.
    moderateur: r.vue === 'enseignant',
    autre,
    // L'avis va à l'autre : il nomme qui écrit — l'élève, pour l'enseignant qui en a plusieurs.
    libelle: ['Lettre de recommandation', d.organisme, moi ? `${moi.prenom} ${moi.nom}` : null].filter(Boolean).join(' — '),
    lisent: lisentPar(async (a) => lus.has(a)),
    role: verdict.garde.session.roles[0] ?? 'inconnu'
  } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  try {
    const c = await charger(request, (await contexte.params).id);
    if ('reponse' in c) return c.reponse;
    const { fuseau } = await lireLaConfiguration(c.base);
    const fil = await leFil(c.base, NATURE, c.id, 'reclamation', c.eleveId);
    const messages = await lesMessages(c.base, fil?.id ?? null, { qui: c.adresse, moderateur: c.moderateur, ecrire: true }, fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(c.base, { frappe, ecrivain: c.adresse, participants: c.autre ? [c.autre] : [], lisent: c.lisent }) });
    return NextResponse.json({ messages, ecrire: true, citations: await nomsDesCitations(c.base, messages.map((m) => m.texte), c.lisent) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  try {
    const c = await charger(request, (await contexte.params).id);
    if ('reponse' in c) return c.reponse;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    const fil = await ouvrirLeFil(c.base, NATURE, c.id, 'reclamation', c.eleveId);
    const { id: messageId, reponduA } = await ecrire(c.base, fil.id, c.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: c.adresse, role: c.role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `recommandation ${c.id}` });

    // L'avis à l'autre, et à qui l'on répond.
    await aviserDuMessage({
      base: c.base,
      creds: await getStalwartCredentials(request),
      filId: fil.id,
      ecrivain: c.adresse,
      de: c.libelle,
      lien: `${origineDe(request)}${ECRAN_DU_SITE}`,
      ouvrir: ECRAN_DU_SITE,
      auteurs: c.autre ? [c.autre] : [],
      reponduA,
      cites: await adressesCitees(c.base, lu.texte, c.lisent)
    });
    return NextResponse.json({ id: messageId }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}

export async function PATCH(request: NextRequest, contexte: Contexte) {
  try {
    const c = await charger(request, (await contexte.params).id);
    if ('reponse' in c) return c.reponse;
    const fil = await leFil(c.base, NATURE, c.id, 'reclamation', c.eleveId);
    if (!fil) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
    let resultat;
    if (corps.masquer === true) {
      resultat = await masquer(c.base, fil.id, messageId, c.adresse, c.moderateur);
    } else {
      const lu = lireLeTexte(corps.texte);
      if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
      resultat = await corriger(c.base, fil.id, messageId, c.adresse, lu.texte);
    }
    if (resultat === 'introuvable') return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await tracer({ sujet: c.adresse, role: c.role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: corps.masquer === true ? 'masqué' : 'corrigé' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
