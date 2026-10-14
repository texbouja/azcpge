import { NextRequest, NextResponse } from 'next/server';
import { droitsSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { origineDe } from '@/lib/lms/origine';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { aAviser, corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { avisDeCommentaire, lireLeTexte } from '@/lib/fils/regles';
import { expedierCourrier } from '@/lib/sis/courrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/**
 * **Le fil d'une annonce** (chantier 0.34, lot 4) — la discussion de 0.23 :
 * quiconque lit l'annonce lit et écrit, le superStaff compris ; l'auteur
 * modère (plan § 5).
 *
 * GET — les messages ; POST `{ texte }` ; PATCH `{ messageId, texte }` ou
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
  return { mur, annonce, droits, role: mur.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { mur, droits } = c;
    const fil = await leFil(mur.base, 'annonce', id, 'discussion');
    const messages = await lesMessages(mur.base, fil?.id ?? null, { qui: mur.lecteur.adresse, moderateur: droits.moderer, ecrire: droits.ecrire }, mur.fuseau);
    return NextResponse.json({ messages, ecrire: droits.ecrire });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { mur, annonce, droits, role } = c;
    if (!droits.ecrire) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });

    const fil = await ouvrirLeFil(mur.base, 'annonce', id, 'discussion');
    const messageId = await ecrire(mur.base, fil.id, mur.lecteur.adresse, lu.texte);
    await tracer({ sujet: mur.lecteur.adresse, role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `annonce ${id}` });

    // L'avis à l'auteur, de l'adresse de qui écrit, un par heure au plus.
    // Un avis qui échoue ne retire pas le message : il est écrit.
    const creds = await getStalwartCredentials(request);
    if (creds && annonce.auteur !== mur.lecteur.adresse && (await aAviser(mur.base, fil.id, [annonce.auteur])).length) {
      const lien = `${origineDe(request)}/lms/annonces/${id}`;
      await expedierCourrier(creds, { destinataire: annonce.auteur, ...avisDeCommentaire(annonce.titre ?? 'Annonce', lien), lien }).catch((error) =>
        logger.error('LMS : l’avis de commentaire n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
      );
    }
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
