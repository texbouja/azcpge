import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsPublications } from '@/db/schema';
import { exigerEcran, gardeDe } from '@/lib/sis/garde';
import { accesA } from '@/lib/sis/rbac';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, acteurPour, relationsDe } from '@/lib/lms/acces';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { activitesVisees, droitsSurLeFil, lienDeLaPublication } from '@/lib/lms/fil-publication';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { aviserDuMessage } from '@/lib/fils/avis';
import { echec } from '@/lib/lms/reponses';

/**
 * **La discussion d'une publication** (chantier 0.23, lot 2).
 *
 * GET — les messages, et ce que qui lit peut en faire ; `?citer=` — qui citer ;
 * POST `{ texte, reponseA? }` — écrire, le fil s'ouvrant au premier message ;
 * PATCH `{ messageId, texte }` — corriger ; `{ messageId, masquer: true }`.
 *
 * Qui ne lit pas la publication reçoit 404, comme pour la publication.
 */
type Contexte = { params: Promise<{ id: string }> };

const introuvable = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

async function charger(request: NextRequest, id: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter', 'lecture');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
  if (!pub) return { reponse: introuvable() } as const;
  const relations = await relationsDe(acteur.base, [id]);
  const activites = await activitesVisees(acteur.base, relations, id);
  const droits = droitsSurLeFil(acteur, pub, relations, activites);
  if (!droits.lire) return { reponse: introuvable() } as const;
  // Qui lit la publication : la même règle, pour l'acteur d'une autre adresse (0.23.1).
  const lisent = lisentPar(async (a) => {
    const garde = await gardeDe(a);
    if (!accesA(garde.session.ecrans, 'lms', 'consulter')) return false;
    return droitsSurLeFil(await acteurPour(garde, acteur.creds, acteur.origine), pub, relations, activites).lire;
  });
  return { acteur, pub, relations, droits, lisent, role: verdict.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, droits, lisent } = c;
    const fil = await leFil(acteur.base, 'publication', id, 'discussion');
    const messages = await lesMessages(acteur.base, fil?.id ?? null, { qui: acteur.adresse, moderateur: droits.moderer, ecrire: droits.ecrire }, acteur.fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(acteur.base, { frappe, ecrivain: acteur.adresse, participants: [pub.auteur, ...messages.map((m) => m.auteur)], lisent }) });
    return NextResponse.json({ messages, ecrire: droits.ecrire, citations: await nomsDesCitations(acteur.base, messages.map((m) => m.texte), lisent) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, relations, droits, lisent, role } = c;
    if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });

    const fil = await ouvrirLeFil(acteur.base, 'publication', id, 'discussion');
    const { id: messageId, reponduA } = await ecrire(acteur.base, fil.id, acteur.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `publication ${id}` });

    // L'avis à l'auteur, et à qui l'on répond.
    await aviserDuMessage({ base: acteur.base, creds: acteur.creds, filId: fil.id, ecrivain: acteur.adresse, de: pub.titre, lien: lienDeLaPublication(acteur.origine, pub, relations), auteurs: [pub.auteur], reponduA, cites: await adressesCitees(acteur.base, lu.texte, lisent) });
    return NextResponse.json({ id: messageId }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}

export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { acteur, droits, role } = c;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
    const fil = await leFil(acteur.base, 'publication', id, 'discussion');
    if (!fil || !messageId) return introuvable();

    let resultat;
    if (corps.masquer === true) {
      resultat = await masquer(acteur.base, fil.id, messageId, acteur.adresse, droits.moderer);
    } else {
      if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
      const lu = lireLeTexte(corps.texte);
      if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
      resultat = await corriger(acteur.base, fil.id, messageId, acteur.adresse, lu.texte);
    }
    if (resultat === 'introuvable') return introuvable();
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `${corps.masquer === true ? 'masque' : 'corrige'} ${messageId}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
