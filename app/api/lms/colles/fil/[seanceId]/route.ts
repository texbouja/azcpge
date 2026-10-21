import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe } from '@/lib/lms/acces';
import { placeDansLeFil } from '@/lib/lms/fil-de-colle';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { aviserDuMessage } from '@/lib/fils/avis';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { echec } from '@/lib/lms/reponses';

/**
 * **Le fil d'une colle** (chantier 0.22.2, lot 5) — `?eleve=` pour le
 * colleur, qui lit celui de chaque élève ; l'élève lit le sien.
 *
 * GET — les messages ; `?citer=` — qui citer ; POST `{ texte, reponseA? }` — écrire, le fil s'ouvrant au premier
 * message ; PATCH `{ messageId, texte }` — corriger ; `{ messageId, masquer: true }`.
 *
 * Qui n'est ni l'élève ni son colleur reçoit 404.
 */
type Contexte = { params: Promise<{ seanceId: string }> };

async function charger(request: NextRequest, seanceId: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter', 'lecture');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const place = await placeDansLeFil(acteur, seanceId, request.nextUrl.searchParams.get('eleve'));
  if (!place) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  // Le fil se tient à deux : l'élève et son colleur (0.23.1).
  const deux = new Set([acteur.adresse, place.autre].filter((a): a is string => !!a).map((a) => a.toLowerCase()));
  const lisent = lisentPar(async (a) => deux.has(a));
  return { acteur, place, lisent, role: verdict.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  try {
    const c = await charger(request, seanceId);
    if ('reponse' in c) return c.reponse;
    const fil = await leFil(c.acteur.base, 'seance_de_colle', seanceId, 'reclamation', c.place.eleveId);
    const messages = await lesMessages(c.acteur.base, fil?.id ?? null, { qui: c.acteur.adresse, moderateur: c.place.qui === 'colleur', ecrire: true }, c.acteur.fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(c.acteur.base, { frappe, ecrivain: c.acteur.adresse, participants: c.place.autre ? [c.place.autre] : [], lisent: c.lisent }) });
    return NextResponse.json({ messages, ecrire: true, citations: await nomsDesCitations(c.acteur.base, messages.map((m) => m.texte), c.lisent) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  try {
    const c = await charger(request, seanceId);
    if ('reponse' in c) return c.reponse;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    const fil = await ouvrirLeFil(c.acteur.base, 'seance_de_colle', seanceId, 'reclamation', c.place.eleveId);
    const { id: messageId, reponduA } = await ecrire(c.acteur.base, fil.id, c.acteur.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: c.acteur.adresse, role: c.role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `colle ${seanceId}` });

    // L'avis à l'autre, et à qui l'on répond.
    await aviserDuMessage({ base: c.acteur.base, creds: c.acteur.creds, filId: fil.id, ecrivain: c.acteur.adresse, de: c.place.libelle, lien: `${c.acteur.origine}/lms/colles`, ouvrir: '/lms/colles', auteurs: c.place.autre ? [c.place.autre] : [], reponduA, cites: await adressesCitees(c.acteur.base, lu.texte, c.lisent) });
    return NextResponse.json({ id: messageId }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}

export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  try {
    const c = await charger(request, seanceId);
    if ('reponse' in c) return c.reponse;
    const fil = await leFil(c.acteur.base, 'seance_de_colle', seanceId, 'reclamation', c.place.eleveId);
    if (!fil) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
    let resultat;
    if (corps.masquer === true) {
      resultat = await masquer(c.acteur.base, fil.id, messageId, c.acteur.adresse, c.place.qui === 'colleur');
    } else {
      const lu = lireLeTexte(corps.texte);
      if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
      resultat = await corriger(c.acteur.base, fil.id, messageId, c.acteur.adresse, lu.texte);
    }
    if (resultat === 'introuvable') return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await tracer({ sujet: c.acteur.adresse, role: c.role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: corps.masquer === true ? 'masqué' : 'corrigé' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
