import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { NextRequest, NextResponse } from 'next/server';
import { adresseInconnue } from '@/lib/lms/droits-nommes';
import { and, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { cohortes, lmsCategories, lmsDroits, lmsPieces, lmsPublications, lmsPublicationsClasses, lmsPublicationsCohortes, lmsVisites, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { acteurDe, contexteDe, peutEcrire, peutLire, relationsDe } from '@/lib/lms/acces';
import { MAX_PIECES, lireChamps, lireDroits, lirePieces } from '@/lib/lms/entree';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { coursDans } from '@/lib/lms/cours';
import { compteDeSesFichiers, creerPublication, piecesDe, refusDeLEspace, type EntreePublication } from '@/lib/lms/publications';
import { CATEGORIE_QUIZ, etatsDesQuiz, ouvrirLeQuizDeLActeur } from '@/lib/lms/quiz-publie';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { MAX_DOCUMENTS, documentsDeLActeur, documentsDesPublications, lierDesDocuments } from '@/lib/lms/documents-publies';
import { clePourLesEcheances, echec } from '@/lib/lms/reponses';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { preparerLesCopies } from '@/lib/lms/preparer-les-copies';
import { convertirLaPublication } from '@/lib/lms/conversion-bureautique';

/**
 * GET /api/lms/publications — le fil d'un cours (`classeId`, `matiereId`),
 * d'un espace commun (`espace`) ou de ce qu'on m'a partagé (`partages`),
 * filtrable par `categorie` et par `q`.
 *
 * Un élève qui ouvre un cours y laisse sa visite : c'est ce qui fait le
 * repère « nouveau » — pour lui seul (plan 0.20, § 7).
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const { base } = acteur;
    const p = request.nextUrl.searchParams;
    const classeId = p.get('classeId');
    const matiereId = p.get('matiereId');
    const espace = p.get('espace');
    const cohorte = p.get('cohorte');
    const categorie = p.get('categorie');
    const q = p.get('q')?.trim().slice(0, 100);

    const filtres = [];
    let coursVu: { classeId: string; matiereId: string } | null = null;

    if (classeId && matiereId) {
      const cours = coursDans(acteur.cours, classeId, matiereId);
      if (!cours) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      coursVu = { classeId, matiereId };
      const visees = base
        .select({ id: lmsPublicationsClasses.publicationId })
        .from(lmsPublicationsClasses)
        .where(eq(lmsPublicationsClasses.classeId, classeId));
      filtres.push(eq(lmsPublications.matiereId, matiereId), eq(lmsPublications.annee, cours.annee), inArray(lmsPublications.id, visees));
    } else if (espace) {
      // Un espace entre professeurs : ses membres seuls (0.02.7).
      if (!acteur.espaces.some((e) => e.id === espace)) {
        return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      }
      filtres.push(eq(lmsPublications.espace, espace));
    } else if (cohorte) {
      // Le fil d'une cohorte : ses membres, qui l'encadre, la direction.
      if (!acteur.tout && !acteur.cohortes.membre.has(cohorte) && !acteur.cohortes.animees.has(cohorte)) {
        return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      }
      const visees = base.select({ id: lmsPublicationsCohortes.publicationId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.cohorteId, cohorte));
      filtres.push(inArray(lmsPublications.id, visees));
    } else if (p.get('partages')) {
      const miens = base.select({ id: lmsDroits.publicationId }).from(lmsDroits).where(eq(lmsDroits.adresse, acteur.adresse));
      filtres.push(inArray(lmsPublications.id, miens));
    } else {
      return NextResponse.json({ error: 'cours_manquant' }, { status: 400 });
    }

    if (categorie) filtres.push(eq(lmsPublications.categorieId, categorie));
    if (q) {
      const motif = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      filtres.push(or(ilike(lmsPublications.titre, motif), ilike(lmsPublications.description, motif)));
    }

    const lignes = await base
      .select()
      .from(lmsPublications)
      .where(and(...filtres))
      .orderBy(desc(lmsPublications.creeeLe))
      .limit(300);

    const relations = await relationsDe(base, lignes.map((l) => l.id));
    const lisibles = lignes.filter((l) => peutLire(acteur, l, relations));
    const pieces = await piecesDe(base, lisibles.map((l) => l.id));
    const documents = await documentsDesPublications(base, lisibles.map((l) => l.id));

    // Le repère « nouveau » : la dernière visite de l'élève à ce cours, puis
    // celle-ci. Qui enseigne ou voit tout n'en a pas — il ne sert qu'à l'élève.
    let vueLe: Date | null = null;
    const eleve = coursVu && !acteur.publier && !acteur.tout;
    if (eleve && coursVu) {
      const [visite] = await base
        .select({ vueLe: lmsVisites.vueLe })
        .from(lmsVisites)
        .where(and(eq(lmsVisites.adresse, acteur.adresse), eq(lmsVisites.classeId, coursVu.classeId), eq(lmsVisites.matiereId, coursVu.matiereId)))
        .limit(1);
      vueLe = visite?.vueLe ?? null;
      await base
        .insert(lmsVisites)
        .values({ adresse: acteur.adresse, classeId: coursVu.classeId, matiereId: coursVu.matiereId, vueLe: new Date() })
        .onConflictDoUpdate({ target: [lmsVisites.adresse, lmsVisites.classeId, lmsVisites.matiereId], set: { vueLe: new Date() } });
    }

    // **Les quiz du fil** (0.68.4) : l'élève voit le sien — à faire, rendu, sa note ; qui l'écrit, ses copies.
    const avecQuiz = lisibles.filter((l) => l.formulaireId);
    const lElevePeutRepondre = !acteur.publier && !acteur.tout;
    const etats = avecQuiz.length
      ? await etatsDesQuiz(
          base,
          avecQuiz.map((l) => l.formulaireId as string),
          lElevePeutRepondre ? await personneParAdresse(base, acteur.adresse) : null,
          new Set(avecQuiz.filter((l) => peutEcrire(acteur, l, relations)).map((l) => l.formulaireId as string)),
          new Date()
        )
      : new Map();

    return NextResponse.json({
      publications: lisibles.map((l) => {
        const ecrit = peutEcrire(acteur, l, relations);
        const siennes = pieces.get(l.id) ?? [];
        return {
          id: l.id,
          titre: l.titre,
          description: l.description,
          categorieId: l.categorieId,
          auteur: l.auteur,
          publieeLe: l.publieeLe,
          publieeLeMurale: l.publieeLe ? heureMuraleDuCentre(l.publieeLe, acteur.fuseau) : null,
          programmeePour: l.programmeePour,
          retireeLe: l.retireeLe,
          echec: ecrit ? l.echec : null,
          pieces: siennes.filter((x) => !x.rattacheeA && (ecrit || !x.enAttente)).length + (documents.get(l.id)?.length ?? 0),
          nouveau: eleve && !!l.publieeLe && (!vueLe || l.publieeLe > vueLe),
          modifiable: ecrit,
          ...(l.formulaireId && etats.has(l.formulaireId) ? { quiz: etats.get(l.formulaireId) } : {})
        };
      })
    });
  } catch (error) {
    return echec(error);
  }
}

/**
 * POST /api/lms/publications — publier. Les pièces sont déjà téléversées dans
 * le compte de l'auteur (`blobId`) ; la route les range dans `lms`.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'publier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    const champs = lireChamps(corps, acteur.maintenant);
    if (!champs.ok) return NextResponse.json({ error: champs.erreur, champs: [champs.champ] }, { status: 400 });
    const pieces = lirePieces(corps.pieces, acteur.maintenant);
    if (!pieces.ok) return NextResponse.json({ error: pieces.erreur, champs: [pieces.champ] }, { status: 400 });
    const droits = lireDroits(corps.droits, acteur.domaine);
    if (!droits.ok) return NextResponse.json({ error: droits.erreur, champs: [droits.champ] }, { status: 400 });
    const inconnue = await adresseInconnue(acteur.base, droits.valeur.map((d) => d.adresse));
    if (inconnue) return NextResponse.json({ error: 'adresse_inconnue', champs: ['droits'], adresse: inconnue }, { status: 400 });

    const espace = typeof corps.espace === 'string' && corps.espace ? corps.espace : null;
    const classeIds = Array.isArray(corps.classeIds) ? [...new Set(corps.classeIds.filter((c): c is string => typeof c === 'string'))] : [];
    let matiereId = typeof corps.matiereId === 'string' ? corps.matiereId : '';
    const cohorteIds = Array.isArray(corps.cohorteIds) ? [...new Set(corps.cohorteIds.filter((c): c is string => typeof c === 'string'))] : [];
    if (espace) {
      const fautifs = refusDeLEspace(classeIds.length, cohorteIds.length, corps.prevenir === true);
      if (fautifs.length) return NextResponse.json({ error: 'espace_entre_professeurs', champs: fautifs }, { status: 400 });
    }

    // **Les cohortes visées** (0.20.1) : celles qu'il a formées, ou qu'il
    // encadre avec `editer` ; de l'année, et pas encore à leur terme.
    if (cohorteIds.length) {
      const visees = await acteur.base
        .select({ id: cohortes.id, annee: cohortes.annee, finLe: cohortes.finLe, matiereId: cohortes.matiereId })
        .from(cohortes)
        .where(inArray(cohortes.id, cohorteIds));
      const aujourdhui = acteur.maintenant.slice(0, 10);
      const permises = visees.filter(
        (k) => acteur.cohortes.animees.get(k.id) === 'editer' && k.annee === acteur.anneeCourante && k.finLe >= aujourdhui
      );
      if (permises.length !== cohorteIds.length) return NextResponse.json({ error: 'cohorte_hors_portee', champs: ['cohorteIds'] }, { status: 400 });
      // Une publication de cohorte seule prend la matière de la cohorte, ou la
      // première de l'auteur.
      if (!classeIds.length && !matiereId) {
        matiereId = permises.find((k) => k.matiereId)?.matiereId ?? acteur.enseignes.find((c) => c.annee === acteur.anneeCourante)?.matiereId ?? '';
      }
      // Choisie parmi toutes (0.20.10) : elle doit exister.
      if (!classeIds.length && matiereId) {
        const [connue] = await acteur.base.select({ id: matieres.id }).from(matieres).where(eq(matieres.id, matiereId)).limit(1);
        if (!connue) return NextResponse.json({ error: 'matiere_inconnue', champs: ['matiereId'] }, { status: 400 });
      }
    }

    // **La portée de l'auteur, pas celle qu'il déclare.** Ses cours de l'année,
    // d'une même matière ; ou un espace dont il est.
    const deLAnnee = acteur.enseignes.filter((c) => c.annee === acteur.anneeCourante);
    if (espace) {
      const lEspace = acteur.espaces.find((e) => e.id === espace);
      if (!lEspace) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const matiere = deLAnnee.find((c) => c.matiere === lEspace.matiere);
      matiereId = matiere?.matiereId ?? matiereId;
      // L'espace de tous les professeurs n'a pas de matière : on prend la première de l'auteur.
      if (!matiereId) matiereId = deLAnnee[0]?.matiereId ?? '';
    } else if (classeIds.length > 0 || cohorteIds.length === 0) {
      if (classeIds.length === 0) return NextResponse.json({ error: 'classe_manquante', champs: ['classeIds'] }, { status: 400 });
      if (classeIds.some((c) => !deLAnnee.some((x) => x.classeId === c && x.matiereId === matiereId))) {
        return NextResponse.json({ error: 'classe_hors_portee', champs: ['classeIds'] }, { status: 400 });
      }
    }
    if (!matiereId) return NextResponse.json({ error: 'matiere_manquante' }, { status: 400 });

    const ctx = contexteDe(acteur);

    // **Reprendre** (lot 5) : les pièces d'une de ses publications, par leur
    // blob dans `lms` — la copie se modifie, l'archive reste intacte.
    const reprises = Array.isArray(corps.reprises) ? [...new Set(corps.reprises.filter((r): r is string => typeof r === 'string'))] : [];
    if (reprises.length) {
      const siennes = await acteur.base
        .select({ id: lmsPieces.id, noeud: lmsPieces.noeud, compte: lmsPublications.compte })
        .from(lmsPieces)
        .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
        .where(and(inArray(lmsPieces.id, reprises), eq(lmsPublications.auteur, acteur.adresse)));
      if (siennes.length !== reprises.length) return NextResponse.json({ error: 'reprise_hors_portee', champs: ['reprises'] }, { status: 400 });
      // Un document reprend ses compagnons (0.32.4).
      const compagnons = await acteur.base
        .select({ noeud: lmsPieces.noeud, rattacheeA: lmsPieces.rattacheeA })
        .from(lmsPieces)
        .where(inArray(lmsPieces.rattacheeA, siennes.map((p) => p.id)));
      // Chaque pièce se lit dans le compte de son dossier : `lms`, ou chez l'auteur (0.42, lot 10.3).
      const compteDe = new Map(siennes.map((p) => [p.id, p.compte ?? ctx.lmsId]));
      const parCompte = new Map<string, string[]>();
      for (const p of [...siennes.map((x) => ({ noeud: x.noeud, compte: compteDe.get(x.id) as string })), ...compagnons.map((c) => ({ noeud: c.noeud, compte: compteDe.get(c.rattacheeA as string) ?? ctx.lmsId }))])
        parCompte.set(p.compte, [...(parCompte.get(p.compte) ?? []), p.noeud]);
      const noeuds = (await Promise.all([...parCompte].map(([compte, ids]) => lireNoeuds(ctx.creds, compte, ids)))).flat();
      const parNoeud = new Map(noeuds.map((n) => [n.id, n]));
      // La nouvelle vit chez son auteur, ou dans l'espace (0.42, lot 10.4) : un fichier repris d'un autre compte s'y recopie,
      // un nœud ne désignant que les blobs de son compte.
      const cible = espace ? ctx.lmsId : await compteDeSesFichiers(ctx.creds);
      const compteDuNoeud = new Map<string, string>();
      for (const [compte, ids] of parCompte) for (const id of ids) compteDuNoeud.set(id, compte);
      for (const n of noeuds) {
        const source = compteDuNoeud.get(n.id);
        if (!n.blobId || !source || source === cible) continue;
        const r = await downloadFileBlob(ctx.creds, source, n.blobId, n.name, n.type || 'application/octet-stream');
        if (!r.ok) continue;
        n.blobId = (await uploadFileBlob(ctx.creds, cible, await r.arrayBuffer(), n.type || 'application/octet-stream')).blobId;
      }
      const fichier = (noeud: string) => {
        const n = parNoeud.get(noeud);
        return n?.blobId ? { blobId: n.blobId, nom: n.name, type: n.type || 'application/octet-stream' } : null;
      };
      if ([...siennes, ...compagnons].some((p) => !fichier(p.noeud))) {
        return NextResponse.json({ error: 'reprise_hors_portee', champs: ['reprises'] }, { status: 400 });
      }
      pieces.valeur.push(
        ...siennes.map((p) => {
          const siens = compagnons.filter((c) => c.rattacheeA === p.id).map((c) => fichier(c.noeud)!);
          return { ...fichier(p.noeud)!, programmeePour: null, ...(siens.length ? { compagnons: siens } : {}) };
        })
      );
      if (pieces.valeur.length > MAX_PIECES) return NextResponse.json({ error: 'trop_de_pieces', champs: ['pieces'] }, { status: 400 });
    }

    // **Les catégories de *Mes cours***, pour un cours comme pour une activité, quelle que soit sa
    // nature (Sadik, 19 nov. 2026, 0.68.4) : celles des natures ne reçoivent plus de publication.
    const [categorie] = await acteur.base.select({ nature: lmsCategories.nature }).from(lmsCategories).where(eq(lmsCategories.id, champs.valeur.categorieId)).limit(1);
    if (!categorie || categorie.nature) return NextResponse.json({ error: 'categorie_inconnue', champs: ['categorieId'] }, { status: 400 });

    // **Un quiz** (0.68.4) : la catégorie *Quiz*, et son fichier du Contenu de qui publie, lu par la règle de l'import.
    const quizVoulu = typeof corps.quiz === 'string' && corps.quiz ? corps.quiz : null;
    if ((champs.valeur.categorieId === CATEGORIE_QUIZ) !== !!quizVoulu) {
      return NextResponse.json({ error: quizVoulu ? 'quiz_hors_categorie' : 'quiz_manquant', champs: ['quiz'] }, { status: 400 });
    }
    let quiz: EntreePublication['quiz'];
    if (quizVoulu) {
      if (espace) return NextResponse.json({ error: 'quiz_entre_professeurs', champs: ['quiz'] }, { status: 400 });
      const lu = await ouvrirLeQuizDeLActeur(acteur, quizVoulu);
      if (!lu.ok) return NextResponse.json({ error: 'quiz_illisible', champs: ['quiz'], erreurs: lu.erreurs }, { status: 400 });
      quiz = { corps: lu.quiz, document: quizVoulu, fuseau: acteur.fuseau };
    }

    const entree = {
      ...champs.valeur,
      ...(quiz ? { quiz } : {}),
      annee: acteur.anneeCourante,
      matiereId,
      classeIds,
      cohorteIds,
      espace,
      droits: droits.valeur,
      pieces: pieces.valeur
    };

    // Les documents liés (0.32.5) : ceux du Contenu de qui publie, et de lui seul.
    const documentsVoulus = Array.isArray(corps.documents) ? [...new Set(corps.documents.filter((d): d is string => typeof d === 'string'))] : [];
    if (documentsVoulus.length > MAX_DOCUMENTS || !(await documentsDeLActeur(acteur, documentsVoulus))) {
      return NextResponse.json({ error: 'document_hors_portee', champs: ['documents'] }, { status: 400 });
    }

    // La clé d'abord : si elle manque, rien ne se publie à moitié.
    await clePourLesEcheances(acteur, [entree.programmeePour, ...entree.pieces.map((x) => x.programmeePour)]);

    const { id, inconnues } = await creerPublication(ctx, acteur.adresse, entree, acteur.maintenant);
    // Les documents de Contenu, liés sans copie (0.32.5).
    if (documentsVoulus.length) await lierDesDocuments(acteur.base, id, documentsVoulus);
    // Ses documents bureautiques se convertissent en PDF tout de suite, la réponse sans les attendre (0.50.2).
    convertirLaPublication(id);
    // Un DS d'espace commun reçoit son dossier `Copies`, et l'avis part (0.99, lot 8).
    await preparerLesCopies(acteur.base, id);

    // **Au journal, ce qui paraît pour des élèves** (0.18) : jamais un espace
    // entre professeurs, que la direction ne lit pas (0.02.7).
    if (!entree.espace && (entree.classeIds.length > 0 || entree.cohorteIds.length > 0)) {
      await noter(acteur.base, {
        sorte: 'publication',
        acteur: acteur.adresse,
        objet: 'lms_publication',
        objetId: id,
        classeIds: entree.classeIds,
        donnees: { titre: entree.titre, programmeePour: entree.programmeePour ?? null }
      });
    }

    await tracer({
      sujet: acteur.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_publication',
      objetId: id,
      detail: `${entree.programmeePour ? `programmée ${entree.programmeePour}` : 'publiée'} · ${entree.pieces.length} pièce(s)`
    });

    return NextResponse.json({ id, inconnues }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}
