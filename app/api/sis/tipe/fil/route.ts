/**
 * **Le fil de la carte TIPE** (chantier 0.90.3) — l'élève et son encadrant
 * s'écrivent sous la carte ; la direction lit et masque.
 *
 * GET `?eleve=` — les messages ; `&citer=` — qui citer ; POST `{ texte, reponseA? }` — écrire, le fil s'ouvrant au
 * premier message ; PATCH `{ messageId, texte }` — corriger ; `{ messageId, masquer: true }`.
 *
 * Qui ne lit pas la carte reçoit 404.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, tipeSujets } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { origineDe } from '@/lib/lms/origine';
import { tracer } from '@/lib/sis/trace';
import { exigerLeTipe, litLaCarte, regardDuCompte } from '@/lib/sis/tipe-regard';
import { corriger, ecrire, leFil, lesMessages, masquer, ouvrirLeFil } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { aviserDuMessage } from '@/lib/fils/avis';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { echec } from '@/lib/lms/reponses';

const NATURE = 'tipe';

async function charger(request: NextRequest) {
  const verdict = await exigerLeTipe(request, 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const base = baseSis();
  const r = await regardDuCompte(base, verdict.garde);
  const eleveId = request.nextUrl.searchParams.get('eleve') ?? '';
  if (!(await litLaCarte(base, r, eleveId))) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;

  const [eleve] = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, eleveId)).limit(1);
  const [sujet] = await base
    .select({ encadrantId: tipeSujets.encadrantId })
    .from(tipeSujets)
    .where(and(eq(tipeSujets.annee, r.annee), eq(tipeSujets.eleveId, eleveId)))
    .limit(1);
  const [encadrant] = sujet?.encadrantId ? await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, sujet.encadrantId)).limit(1) : [];

  // Le fil se tient à deux : l'élève et son encadrant. La direction lit, sans écrire.
  const adresse = verdict.garde.adresse;
  const deux = [eleve?.email, encadrant?.email].filter((a): a is string => !!a);
  const ecrit = r.vue === 'eleve' || r.vue === 'encadrant';
  const autre = deux.find((a) => a.toLowerCase() !== adresse.toLowerCase()) ?? null;
  const lus = new Set([adresse, ...deux].map((a) => a.toLowerCase()));
  return {
    base,
    garde: verdict.garde,
    annee: r.annee,
    eleveId,
    adresse,
    ecrit,
    moderateur: r.vue !== 'eleve',
    autre,
    // L'avis va à l'autre : l'élève le lit dans *Mon TIPE*.
    ouvrir: r.vue === 'eleve' ? '/sis/tipe-suivi' : '/sis/mon-tipe',
    libelle: `TIPE — ${eleve ? `${eleve.prenom} ${eleve.nom}` : ''}`.trim(),
    lisent: lisentPar(async (a) => lus.has(a)),
    role: verdict.garde.session.roles[0] ?? 'inconnu'
  } as const;
}

export async function GET(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    const { fuseau } = await lireLaConfiguration(c.base);
    const fil = await leFil(c.base, NATURE, c.annee, 'reclamation', c.eleveId);
    const messages = await lesMessages(c.base, fil?.id ?? null, { qui: c.adresse, moderateur: c.moderateur, ecrire: c.ecrit }, fuseau);
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(c.base, { frappe, ecrivain: c.adresse, participants: c.autre ? [c.autre] : [], lisent: c.lisent }) });
    return NextResponse.json({ messages, ecrire: c.ecrit, citations: await nomsDesCitations(c.base, messages.map((m) => m.texte), c.lisent) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    if (!c.ecrit) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    const fil = await ouvrirLeFil(c.base, NATURE, c.annee, 'reclamation', c.eleveId);
    const { id: messageId, reponduA } = await ecrire(c.base, fil.id, c.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: c.adresse, role: c.role, genre: 'ecriture', objet: 'fil', objetId: fil.id, detail: `TIPE ${c.eleveId}` });

    // L'avis à l'autre, et à qui l'on répond.
    const origine = origineDe(request);
    await aviserDuMessage({ base: c.base, creds: await getStalwartCredentials(request), filId: fil.id, ecrivain: c.adresse, de: c.libelle, lien: `${origine}${c.ouvrir}`, ouvrir: c.ouvrir, auteurs: c.autre ? [c.autre] : [], reponduA, cites: await adressesCitees(c.base, lu.texte, c.lisent) });
    return NextResponse.json({ id: messageId }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const c = await charger(request);
    if ('reponse' in c) return c.reponse;
    const fil = await leFil(c.base, NATURE, c.annee, 'reclamation', c.eleveId);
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
