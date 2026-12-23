import { NextRequest, NextResponse } from 'next/server';
import { CATEGORIE_QUIZ } from '@/lib/lms/quiz-publie';
import { adresseInconnue } from '@/lib/lms/droits-nommes';
import { eq } from 'drizzle-orm';
import { lmsCategories, lmsPieces, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, contexteDe, estArchivee, peutEcrire, peutLire, relationsDe, ouverteALaDirection } from '@/lib/lms/acces';
import { lireChamps, lireDroits, lirePieces } from '@/lib/lms/entree';
import { lireNoeuds } from '@/lib/lms/fichiers';
import {
  ajouterPieces,
  modifierPublication,
  piecesDe,
  refusDeLEspace,
  retirerPiece,
  supprimerPublication
} from '@/lib/lms/publications';
import { clePourLesEcheances, echec } from '@/lib/lms/reponses';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { MAX_DOCUMENTS, delierUnDocument, documentsDeLActeur, documentsDesPublications, lierDesDocuments, nomsDesDocuments } from '@/lib/lms/documents-publies';
import { logger } from '@/lib/logger';
import { convertirLaPublication } from '@/lib/lms/conversion-bureautique';
import { preparerLesCopies } from '@/lib/lms/preparer-les-copies';
import { CATEGORIE_DS } from '@/lib/lms/releve-des-copies';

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
    // Les documents liés (0.32.5), nommés comme ils le sont aujourd'hui dans le Contenu de l'auteur.
    const liens = (await documentsDesPublications(acteur.base, [id])).get(id) ?? [];
    const noms = await nomsDesDocuments(acteur, pub.auteur, liens.map((l) => l.document)).catch((e) => {
      logger.warn('lms : les documents liés ne se lisent pas', { publication: id, error: e instanceof Error ? e.message : String(e) });
      return new Map<string, string | null>();
    });

    // **Stalwart tranche.** Le nom, la taille et le type se lisent dans Files,
    // au nom du lecteur : une pièce qu'il ne peut pas lire ne revient pas.
    // Le dossier vit dans `lms` ou chez son auteur (0.42, lot 10.3) : l'écran lit ses pièces là où il est.
    const compte = pub.compte ?? acteur.lmsId;
    const noeuds = compte ? await lireNoeuds(acteur.creds, compte, montrees.map((p) => p.noeud)).catch(() => []) : [];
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
        publieeLeMurale: pub.publieeLe ? heureMuraleDuCentre(pub.publieeLe, acteur.fuseau) : null,
        programmeePour: pub.programmeePour,
        retireeLe: pub.retireeLe,
        modifieeLe: pub.modifieeLe,
        prevenir: pub.prevenir,
        directionAccede: pub.directionAccede,
        solutions: pub.solutions,
        echec: ecrit ? pub.echec : null,
        classeIds: relations.classes.get(id) ?? [],
        droits: ecrit ? relations.droits.get(id) ?? [] : [],
        modifiable: ecrit,
        auteurEstMoi: pub.auteur === acteur.adresse,
        archivee: estArchivee(acteur, pub, relations),
        formulaireId: pub.formulaireId,
        quizDocument: pub.auteur === acteur.adresse ? pub.quizDocument : null
      },
      lmsId: compte,
      // Le nœud du document, à son auteur seul : de quoi reprendre la publication.
      documents: liens.map((l) => ({ id: l.id, nom: noms.get(l.document) ?? null, ...(pub.auteur === acteur.adresse ? { document: l.document } : {}) })),
      pieces: montrees
        .map((p) => {
          const n = parNoeud.get(p.noeud);
          return n
            ? { id: p.id, nom: n.name, type: n.type ?? null, taille: n.size ?? null, blobId: n.blobId ?? null, programmeePour: p.programmeePour, enAttente: p.enAttente, rattacheeA: p.rattacheeA }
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
    if (pub.espace) {
      const brut = (corps.champs ?? {}) as Record<string, unknown>;
      const fautifs = refusDeLEspace(Array.isArray(corps.classeIds) ? corps.classeIds.length : 0, 0, brut.prevenir === true);
      if (fautifs.length) return NextResponse.json({ error: 'espace_entre_professeurs', champs: fautifs }, { status: 400 });
    }
    const ctx = contexteDe(acteur);
    const modification: Parameters<typeof modifierPublication>[2] = {};

    if (corps.champs && typeof corps.champs === 'object') {
      const brut = corps.champs as Record<string, unknown>;
      const champs = lireChamps({ categorieId: pub.categorieId, titre: pub.titre, ...brut }, acteur.maintenant);
      if (!champs.ok) return NextResponse.json({ error: champs.erreur, champs: [champs.champ] }, { status: 400 });
      modification.titre = champs.valeur.titre;
      modification.description = 'description' in brut ? champs.valeur.description : undefined;
      // **Un quiz le reste** (0.68.4) : sa catégorie tient à son quiz, qui naît avec la publication.
      if ((champs.valeur.categorieId === CATEGORIE_QUIZ) !== (pub.categorieId === CATEGORIE_QUIZ)) return NextResponse.json({ error: 'quiz_categorie_figee', champs: ['categorieId'] }, { status: 400 });
      // Une autre catégorie : de *Mes cours* (0.68.4) ; une publication d'avant garde la sienne.
      if (champs.valeur.categorieId !== pub.categorieId) {
        const [categorie] = await acteur.base.select({ nature: lmsCategories.nature }).from(lmsCategories).where(eq(lmsCategories.id, champs.valeur.categorieId)).limit(1);
        if (!categorie || categorie.nature) return NextResponse.json({ error: 'categorie_inconnue', champs: ['categorieId'] }, { status: 400 });
      }
      modification.categorieId = champs.valeur.categorieId;
      if ('prevenir' in brut) modification.prevenir = champs.valeur.prevenir;
      // **Ouverte ou fermée à la direction** (0.20.7) : le choix de l'auteur, sur son œuvre.
      if ('directionAccede' in brut && champs.valeur.directionAccede !== pub.directionAccede) {
        if (pub.auteur !== acteur.adresse) return NextResponse.json({ error: 'choix_de_l_auteur' }, { status: 403 });
        modification.directionAccede = champs.valeur.directionAccede;
      }
      if ('solutions' in brut) modification.solutions = champs.valeur.solutions;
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
      const inconnue = await adresseInconnue(acteur.base, droits.valeur.map((d) => d.adresse));
      if (inconnue) return NextResponse.json({ error: 'adresse_inconnue', champs: ['droits'], adresse: inconnue }, { status: 400 });
      modification.droits = droits.valeur;
    }

    const ajout = lirePieces(corps.ajouter, acteur.maintenant);
    if (!ajout.ok) return NextResponse.json({ error: ajout.erreur, champs: [ajout.champ] }, { status: 400 });
    if (ajout.valeur.some((p) => p.programmeePour) && pub.auteur !== acteur.adresse) {
      return NextResponse.json({ error: 'heure_de_l_auteur' }, { status: 403 });
    }

    // Lier un document (0.32.5) revient à l'auteur : ce sont ses documents qui se lisent.
    const aLier = Array.isArray(corps.lier) ? [...new Set(corps.lier.filter((d): d is string => typeof d === 'string'))] : [];
    if (aLier.length && pub.auteur !== acteur.adresse) return NextResponse.json({ error: 'document_de_l_auteur' }, { status: 403 });
    if (aLier.length > MAX_DOCUMENTS || !(await documentsDeLActeur(acteur, aLier))) {
      return NextResponse.json({ error: 'document_hors_portee', champs: ['documents'] }, { status: 400 });
    }

    await clePourLesEcheances(acteur, [modification.programmeePour ?? null, ...ajout.valeur.map((p) => p.programmeePour)]);

    const inconnues = await modifierPublication(ctx, id, modification);
    if (ajout.valeur.length) await ajouterPieces(ctx, id, ajout.valeur, acteur.maintenant);
    // Une pièce ajoutée, ou la publication rendue visible : ses documents bureautiques se convertissent (0.50.2).
    convertirLaPublication(id);
    if (aLier.length) await lierDesDocuments(acteur.base, id, aLier);
    // Devenu DS d'espace commun : son dossier `Copies`, et l'avis (0.99, lot 8).
    if (modification.categorieId === CATEGORIE_DS && pub.categorieId !== CATEGORIE_DS) await preparerLesCopies(acteur.base, id);
    const aDelier = Array.isArray(corps.delier) ? corps.delier.filter((x): x is string => typeof x === 'string') : [];
    for (const lien of aDelier) await delierUnDocument(acteur.base, id, lien);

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
      detail: `modifiée · +${ajout.valeur.length + aLier.length} −${aRetirer.length + aDelier.length} pièce(s)`
    });

    return NextResponse.json({ id, inconnues });
  } catch (error) {
    return echec(error);
  }
}

/** DELETE — supprimer (0.20.2) : la publication disparaît ; son dossier reste à l'auteur seul, dans Files. */
export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const c = await charger(request, id, 'consulter');
    if ('reponse' in c) return c.reponse;
    const { acteur, pub, garde } = c;
    // Supprimer revient à l'auteur, ou à l'administration sur ce qui est publié aux élèves (plan 0.20, § 5 ; 0.02.7).
    if (pub.auteur !== acteur.adresse && !(acteur.administrer && ouverteALaDirection(pub, c.relations))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    await supprimerPublication(contexteDe(acteur), id);
    await tracer({
      sujet: acteur.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_publication',
      objetId: id,
      detail: pub.auteur === acteur.adresse ? 'supprimée par l’auteur' : `supprimée par l’administration (auteur ${pub.auteur})`
    });
    return NextResponse.json({ id });
  } catch (error) {
    return echec(error);
  }
}
