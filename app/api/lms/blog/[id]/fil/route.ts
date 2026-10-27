import { NextRequest, NextResponse } from 'next/server';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { leBlogueur } from '@/lib/lms/blog-route';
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
 * **Le fil d'un article** (chantier 0.36) — la discussion de 0.23, comme
 * celle d'une annonce (0.34) : quiconque lit un article publié lit et
 * écrit ; l'auteur modère. Un brouillon n'a pas de fil.
 *
 * GET — les messages ; `?citer=` — qui citer ; POST `{ texte, reponseA? }` ; PATCH `{ messageId, texte }` ou
 * `{ messageId, masquer: true }`. Qui ne lit pas l'article reçoit 404.
 */
type Contexte = { params: Promise<{ id: string }> };

const introuvable = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

async function charger(request: NextRequest, id: string) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse } as const;
  const article = await lireLArticle(mur.base, id);
  const gestes = article ? gestesSurLArticle((await leBlogueur(mur)), article) : null;
  if (!article || !gestes?.commenter) return { reponse: introuvable() } as const;
  const droits = { lire: true, ecrire: true, moderer: gestes.moderer };
  // Un article publié se lit par quiconque entre au mur (0.23.1).
  const lisent = lisentPar(async (a) => !!(await lecteurDuMur(mur.base, a)));
  return { mur, article, droits, lisent, role: mur.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { mur, article, droits, lisent } = c;
    const fil = await leFil(mur.base, 'article', id, 'discussion');
    const messages = await lesMessages(mur.base, fil?.id ?? null, { qui: mur.lecteur.adresse, moderateur: droits.moderer, ecrire: droits.ecrire }, mur.fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(mur.base, { frappe, ecrivain: mur.lecteur.adresse, participants: [article.auteur, ...messages.map((m) => m.auteur)], lisent }) });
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
    const { mur, article, droits, lisent, role } = c;
    if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });

    const fil = await ouvrirLeFil(mur.base, 'article', id, 'discussion');
    const { id: messageId, reponduA } = await ecrire(mur.base, fil.id, mur.lecteur.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: mur.lecteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `article ${id}` });

    // L'avis à l'auteur, et à qui l'on répond.
    await aviserDuMessage({ base: mur.base, creds: await getStalwartCredentials(request), filId: fil.id, ecrivain: mur.lecteur.adresse, de: article.titre, lien: `${origineDe(request)}/mur/articles/${id}`, auteurs: [article.auteur], reponduA, cites: await adressesCitees(mur.base, lu.texte, lisent) });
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
    const fil = await leFil(mur.base, 'article', id, 'discussion');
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
