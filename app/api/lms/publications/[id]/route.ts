import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsPieces, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, contexteDe, peutEcrire, peutLire, relationsDe } from '@/lib/lms/acces';
import { lireChamps, lireDroits, lirePieces } from '@/lib/lms/entree';
import { lireNoeuds } from '@/lib/lms/fichiers';
import {
  ajouterPieces,
  modifierPublication,
  piecesDe,
  retirerPiece,
  retirerPublication,
  supprimerPublication,
  type SortDesFichiers
} from '@/lib/lms/publications';
import { clePourLesEcheances, echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

async function charger(request: NextRequest, id: string, action: string, minimum: 'lecture' | 'ecriture' = 'lecture') {
  const verdict = await exigerEcran(request, 'lms', action, minimum);
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
  // Hors de portée, introuvable : la règle du 404 du SIS.
  if (!pub) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const relations = await relationsDe(acteur.base, [id]);
  return { acteur, pub, relations, garde: verdict.garde } as const;
}

/** GET — la publication et ses pièces, lues au nom de qui demande. */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id, 'consulter');
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, relations } = c;
    if (!peutLire(acteur, pub, relations)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const ecrit = peutEcrire(acteur, pub, relations);
    const pieces = (await piecesDe(acteur.base, [id])).get(id) ?? [];
    const montrees = pieces.filter((p) => ecrit || !p.enAttente);

    // **Stalwart tranche.** Le nom, la taille et le type se lisent dans Files,
    // au nom du lecteur : une pièce qu'il ne peut pas lire ne revient pas.
    const noeuds = acteur.lmsId ? await lireNoeuds(acteur.creds, acteur.lmsId, montrees.map((p) => p.noeud)).catch(() => []) : [];
    const parNoeud = new Map(noeuds.map((n) => [n.id, n]));

    return NextResponse.json({
      publication: {
        id: pub.id,
        titre: pub.titre,
        description: pub.description,
        categorieId: pub.categorieId,
        matiereId: pub.matiereId,
        espace: pub.espace,
        auteur: pub.auteur,
        publieeLe: pub.publieeLe,
        programmeePour: pub.programmeePour,
        retireeLe: pub.retireeLe,
        modifieeLe: pub.modifieeLe,
        prevenir: pub.prevenir,
        echec: ecrit ? pub.echec : null,
        classeIds: relations.classes.get(id) ?? [],
        droits: ecrit ? relations.droits.get(id) ?? [] : [],
        modifiable: ecrit,
        auteurEstMoi: pub.auteur === acteur.adresse,
        retirable: acteur.administrer && pub.auteur !== acteur.adresse && !!pub.publieeLe && !pub.retireeLe
      },
      lmsId: acteur.lmsId,
      pieces: montrees
        .map((p) => {
          const n = parNoeud.get(p.noeud);
          return n
            ? { id: p.id, nom: n.name, type: n.type ?? null, taille: n.size ?? null, blobId: n.blobId ?? null, programmeePour: p.programmeePour, enAttente: p.enAttente }
            : null;
        })
        .filter(Boolean)
    });
  } catch (error) {
    return echec(error);
  }
}

/**
 * PATCH — corriger : les champs, les classes, les droits ; ajouter ou
 * retirer des pièces. Seul l'auteur change l'heure : la clé est la sienne.
 */
export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id, 'consulter');
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, relations, garde } = c;
    if (!peutEcrire(acteur, pub, relations)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const ctx = contexteDe(acteur);
    const modification: Parameters<typeof modifierPublication>[2] = {};

    if (corps.champs && typeof corps.champs === 'object') {
      const brut = corps.champs as Record<string, unknown>;
      const champs = lireChamps({ categorieId: pub.categorieId, titre: pub.titre, ...brut }, acteur.maintenant);
      if (!champs.ok) return NextResponse.json({ error: champs.erreur, champs: [champs.champ] }, { status: 400 });
      modification.titre = champs.valeur.titre;
      modification.description = 'description' in brut ? champs.valeur.description : undefined;
      modification.categorieId = champs.valeur.categorieId;
      if ('prevenir' in brut) modification.prevenir = champs.valeur.prevenir;
      if ('programmeePour' in brut) {
        if (pub.auteur !== acteur.adresse) return NextResponse.json({ error: 'heure_de_l_auteur' }, { status: 403 });
        if (pub.publieeLe) return NextResponse.json({ error: 'deja_publiee' }, { status: 409 });
        modification.programmeePour = champs.valeur.programmeePour;
      }
    }

    if (Array.isArray(corps.classeIds)) {
      const voulues = [...new Set(corps.classeIds.filter((x): x is string => typeof x === 'string'))];
      const siennes = acteur.enseignes.filter((x) => x.annee === pub.annee && x.matiereId === pub.matiereId).map((x) => x.classeId);
      if (!acteur.administrer && voulues.some((x) => !siennes.includes(x) && !(relations.classes.get(id) ?? []).includes(x))) {
        return NextResponse.json({ error: 'classe_hors_portee', champs: ['classeIds'] }, { status: 400 });
      }
      modification.classeIds = voulues;
    }

    if (corps.droits !== undefined) {
      const droits = lireDroits(corps.droits, acteur.domaine);
      if (!droits.ok) return NextResponse.json({ error: droits.erreur, champs: [droits.champ] }, { status: 400 });
      modification.droits = droits.valeur;
    }

    const ajout = lirePieces(corps.ajouter, acteur.maintenant);
    if (!ajout.ok) return NextResponse.json({ error: ajout.erreur, champs: [ajout.champ] }, { status: 400 });
    if (ajout.valeur.some((p) => p.programmeePour) && pub.auteur !== acteur.adresse) {
      return NextResponse.json({ error: 'heure_de_l_auteur' }, { status: 403 });
    }

    await clePourLesEcheances(acteur, [modification.programmeePour ?? null, ...ajout.valeur.map((p) => p.programmeePour)]);

    const inconnues = await modifierPublication(ctx, id, modification);
    if (ajout.valeur.length) await ajouterPieces(ctx, id, ajout.valeur, acteur.maintenant);

    const aRetirer = Array.isArray(corps.retirer) ? corps.retirer.filter((x): x is string => typeof x === 'string') : [];
    if (aRetirer.length) {
      const siennes = await acteur.base.select({ id: lmsPieces.id }).from(lmsPieces).where(eq(lmsPieces.publicationId, id));
      for (const pieceId of aRetirer.filter((x) => siennes.some((s) => s.id === x))) await retirerPiece(ctx, pieceId);
    }

    await tracer({
      sujet: acteur.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_publication',
      objetId: id,
      detail: `modifiée · +${ajout.valeur.length} −${aRetirer.length} pièce(s)`
    });

    return NextResponse.json({ id, inconnues });
  } catch (error) {
    return echec(error);
  }
}

/**
 * DELETE — l'auteur supprime : la publication quitte le LMS, et ses fichiers
 * suivent sa réponse (`?fichiers=supprimer|garder`). L'administration retire
 * la publication d'un autre : plus personne ne la lit, et le dossier reste à
 * l'auteur (plan 0.20, § 5).
 */
export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id, 'consulter');
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, garde } = c;
    const auteur = pub.auteur === acteur.adresse;
    if (!auteur && !acteur.administrer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const fichiers = request.nextUrl.searchParams.get('fichiers');
    if (auteur && fichiers !== 'supprimer' && fichiers !== 'garder') {
      return NextResponse.json({ error: 'fichiers_manquant' }, { status: 400 });
    }

    if (auteur) await supprimerPublication(contexteDe(acteur), id, fichiers as SortDesFichiers);
    else await retirerPublication(contexteDe(acteur), id);
    await tracer({
      sujet: acteur.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_publication',
      objetId: id,
      detail: auteur
        ? `supprimée par l’auteur · « ${pub.titre} » · fichiers ${fichiers === 'garder' ? 'gardés' : 'supprimés'}`
        : `retirée par l’administration (auteur ${pub.auteur})`
    });
    return NextResponse.json({ id, supprimee: auteur });
  } catch (error) {
    return echec(error);
  }
}
