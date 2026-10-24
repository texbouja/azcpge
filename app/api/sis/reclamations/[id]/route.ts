import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { clore, corriger, ecrire, leFilParId, lesMessages, masquer } from '@/lib/fils/fils-en-base';
import { lireLeTexte } from '@/lib/fils/regles';
import { libelleDuCours, NATURES_DE_RECLAMATION, objetDeLEleve, type NatureDeReclamation } from '@/lib/sis/reclamations';
import { adresseDeLEleve, aviser, lecteurDe } from '@/lib/sis/reclamations-route';
import { aviserDuMessage } from '@/lib/fils/avis';
import { aCiter, adressesCitees, lisentPar, nomsDesCitations } from '@/lib/fils/citer';
import { gardeDe } from '@/lib/sis/garde';
import { accesA } from '@/lib/sis/rbac';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { origineDe } from '@/lib/lms/origine';
import { noter } from '@/lib/sis/evenements';

/**
 * **Une réclamation** (chantier 0.23, lot 3) — son fil, pour l'élève qui la
 * porte et pour la scolarité.
 *
 * GET — les messages, l'objet, l'état. POST `{ texte, reponseA? }` — répondre, tant
 * qu'elle est ouverte. PATCH `{ clore: true }` — la scolarité la clôt, une
 * réponse donnée ; `{ messageId, masquer: true }` ; `{ messageId, texte }`.
 * Hors de portée : 404.
 */
type Contexte = { params: Promise<{ id: string }> };
const introuvable = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

/** Qui lit une réclamation : l'élève qui la porte, et qui consulte les réclamations (0.23.1). */
const lisentLaReclamation = (eleve: string | null) =>
  lisentPar(async (a) => a === eleve?.toLowerCase() || !!accesA((await gardeDe(a)).session.ecrans, 'reclamations', 'consulter'));

const echec = (quoi: string, error: unknown) => {
  logger.error(`SIS : la réclamation ${quoi}`, { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
};

async function charger(request: NextRequest, id: string) {
  const r = await lecteurDe(request);
  if ('reponse' in r) return r;
  const { lecteur } = r;
  const fil = await leFilParId(lecteur.base, id);
  // Le fil d'une colle (0.22.2) est entre l'élève et son colleur : la scolarité ne l'ouvre pas.
  if (!fil || fil.forme !== 'reclamation' || !fil.eleveId || !(NATURES_DE_RECLAMATION as readonly string[]).includes(fil.nature)) return { reponse: introuvable() };
  if (lecteur.eleveId && fil.eleveId !== lecteur.eleveId) return { reponse: introuvable() };
  const ouverte = fil.etat === 'ouverte';
  // L'élève écrit dans la sienne, la scolarité dans toutes ; la direction lit.
  const ecrit = ouverte && (!!lecteur.eleveId || lecteur.traiter);
  const objet = await objetDeLEleve(lecteur.base, fil.nature as NatureDeReclamation, fil.objetId, fil.eleveId);
  // Une absence levée n'a plus d'objet : le cours visé la nomme (0.23.2).
  const libelle = objet?.libelle ?? (fil.nature === 'absence' ? await libelleDuCours(lecteur.base, fil.objetId) : null) ?? '—';
  return { lecteur, fil, ecrit, objet, libelle, eleveId: fil.eleveId };
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { lecteur, fil, ecrit, objet, libelle, eleveId } = c;
    const messages = await lesMessages(lecteur.base, fil.id, { qui: lecteur.garde.adresse, moderateur: lecteur.traiter, ecrire: ecrit }, lecteur.fuseau);
    const lisent = lisentLaReclamation(await adresseDeLEleve(lecteur, eleveId));
    const frappe = request.nextUrl.searchParams.get('citer');
    if (frappe !== null) return NextResponse.json({ personnes: await aCiter(lecteur.base, { frappe, ecrivain: lecteur.garde.adresse, participants: messages.map((m) => m.auteur), lisent }) });
    return NextResponse.json({
      messages,
      citations: await nomsDesCitations(lecteur.base, messages.map((m) => m.texte), lisent),
      ecrire: ecrit,
      reclamation: {
        id: fil.id,
        etat: fil.etat,
        nature: fil.nature,
        libelle: libelle,
        ecran: lecteur.eleveId ? null : (objet?.ecran ?? (fil.nature === 'absence' ? `/sis/absences?eleve=${encodeURIComponent(fil.eleveId ?? "")}` : null)),
        // Clore demande une réponse de la scolarité (plan § 5).
        clore: lecteur.traiter && fil.etat === 'ouverte' && messages.some((m) => m.auteur !== messages[0]?.auteur)
      }
    });
  } catch (error) {
    return echec('ne se lit pas', error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { lecteur, fil, ecrit, libelle, eleveId } = c;
    if (!ecrit) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLeTexte(corps.texte);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    const { id: messageId, reponduA } = await ecrire(lecteur.base, fil.id, lecteur.garde.adresse, lu.texte, corps.reponseA);
    await tracer({ sujet: lecteur.garde.adresse, role: lecteur.role, genre: 'ecriture', objet: 'reclamation', objetId: fil.id, detail: 'message' });
    const versEleve = lecteur.eleveId ? null : await adresseDeLEleve(lecteur, eleveId);
    await aviser(request, lecteur, { filId: fil.id, versEleve, libelle: libelle, texte: lu.texte });
    // Après l'avis habituel : la cadence d'une heure n'en fait pas un second.
    const eleve = versEleve ?? (await adresseDeLEleve(lecteur, eleveId));
    const pourLEleve = !!reponduA && reponduA === eleve;
    await aviserDuMessage({ base: lecteur.base, creds: await getStalwartCredentials(request), filId: fil.id, ecrivain: lecteur.garde.adresse, de: libelle, lien: `${origineDe(request)}${pourLEleve ? '/sis/fiche' : '/sis/reclamations'}`, reponduA, cites: await adressesCitees(lecteur.base, lu.texte, lisentLaReclamation(eleve)) });
    return NextResponse.json({ id: messageId }, { status: 201 });
  } catch (error) {
    return echec('ne s’écrit pas', error);
  }
}

export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id);
    if ('reponse' in c) return c.reponse;
    const { lecteur, fil, ecrit, libelle, eleveId } = c;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    let resultat;
    let detail: string;
    if (corps.clore === true) {
      if (!lecteur.traiter) return NextResponse.json({ error: 'refuse' }, { status: 403 });
      resultat = await clore(lecteur.base, fil.id, lecteur.garde.adresse);
      detail = 'close';
    } else {
      const messageId = typeof corps.messageId === 'string' ? corps.messageId : '';
      if (!messageId) return introuvable();
      if (corps.masquer === true) {
        resultat = await masquer(lecteur.base, fil.id, messageId, lecteur.garde.adresse, lecteur.traiter);
        detail = `masque ${messageId}`;
      } else {
        if (!ecrit) return NextResponse.json({ error: 'lecture_seule' }, { status: 403 });
        const lu = lireLeTexte(corps.texte);
        if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
        resultat = await corriger(lecteur.base, fil.id, messageId, lecteur.garde.adresse, lu.texte);
        detail = `corrige ${messageId}`;
      }
    }
    if (resultat === 'introuvable') return introuvable();
    if (resultat === 'refuse') return NextResponse.json({ error: 'refuse' }, { status: 409 });
    await tracer({ sujet: lecteur.garde.adresse, role: lecteur.role, genre: 'ecriture', objet: 'reclamation', objetId: fil.id, detail });
    if (corps.clore === true) {
      await noter(lecteur.base, { sorte: 'reclamation', acteur: lecteur.garde.adresse, objet: 'personne', objetId: eleveId, donnees: { geste: 'close', nature: fil.nature, libelle: libelle } });
      const versEleve = await adresseDeLEleve(lecteur, eleveId);
      if (versEleve) await aviser(request, lecteur, { filId: fil.id, versEleve, libelle: libelle, texte: 'Réclamation close.' });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec('ne se modifie pas', error);
  }
}
