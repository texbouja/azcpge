import { NextRequest, NextResponse } from 'next/server';
import { droitsSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur, lecteurDuMur } from '@/lib/lms/mur-route';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { echec } from '@/lib/lms/reponses';
import { origineDe } from '@/lib/lms/origine';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { aviserDuMessage } from '@/lib/fils/avis';
import { tracer } from '@/lib/sis/trace';

/**
 * **Le fil d'une annonce** (chantier 0.34, lot 4) — la discussion de 0.23 :
 * quiconque lit l'annonce lit et écrit, le superStaff compris ; l'auteur
 * modère (plan § 5).
 *
 * GET — les messages ; `?citer=` — qui citer ; POST `{ texte, reponseA? }` ; PATCH `{ messageId, texte }` ou
 * `{ messageId, masquer: true }`. Qui ne lit pas l'annonce reçoit 404.
 */
type Contexte = { params: Promise<{ id: string }> };

const introuvable = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

async function charger(request: NextRequest, id: string) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse } as const;
  const annonce = await lireLAnnonce(mur.base, id);
  if (!annonce) return { reponse: introuvable() } as const;
  const droits = droitsSurLAnnonce(mur.lecteur, annonce);
  if (!droits.lire) return { reponse: introuvable() } as const;
  // Qui lit l'annonce : la même règle, pour une autre adresse (0.23.1).
  const lisent = lisentPar(async (a) => {
    const l = await lecteurDuMur(mur.base, a);
    return !!l && droitsSurLAnnonce(l, annonce).lire;
  });
  return { mur, annonce, droits, lisent, role: mur.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { mur, annonce, droits, lisent } = c;
    const fil = await leFil(mur.base, 'annonce', id, 'discussion');
    const messages = await lesMessages(mur.base, fil?.id ?? null, { qui: mur.lecteur.adresse, moderateur: droits.moderer, ecrire: droits.ecrire }, mur.fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(mur.base, { frappe, ecrivain: mur.lecteur.adresse, participants: [annonce.auteur, ...messages.map((m) => m.auteur)], lisent }) });
    return NextResponse.json({ messages, ecrire: droits.ecrire, citations: await nomsDesCitations(mur.base, messages.map((m) => m.texte), lisent) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { mur, annonce, droits, lisent, role } = c;
    if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });

    const fil = await ouvrirLeFil(mur.base, 'annonce', id, 'discussion');
    const { id: messageId, reponduA } = await ecrire(mur.base, fil.id, mur.lecteur.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: mur.lecteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `annonce ${id}` });

    // L'avis à l'auteur, et à qui l'on répond.
    await aviserDuMessage({ base: mur.base, creds: await getStalwartCredentials(request), filId: fil.id, ecrivain: mur.lecteur.adresse, de: annonce.titre ?? 'Annonce', lien: `${origineDe(request)}/mur/annonces/${id}`, auteurs: [annonce.auteur], reponduA, cites: await adressesCitees(mur.base, lu.texte, lisent) });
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
    const { mur, droits, role } = c;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
    const fil = await leFil(mur.base, 'annonce', id, 'discussion');
    if (!fil || !messageId) return introuvable();

    let resultat;
    if (corps.masquer === true) {
      resultat = await masquer(mur.base, fil.id, messageId, mur.lecteur.adresse, droits.moderer);
    } else {
      if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
      const lu = lireLeTexte(corps.texte);
      if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
      resultat = await corriger(mur.base, fil.id, messageId, mur.lecteur.adresse, lu.texte);
    }
    if (resultat === 'introuvable') return introuvable();
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await tracer({ sujet: mur.lecteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `${corps.masquer === true ? 'masque' : 'corrige'} ${messageId}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
