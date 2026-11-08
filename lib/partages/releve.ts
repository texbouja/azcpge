import { eq, inArray, isNotNull } from 'drizzle-orm';
import { lmsCorbeille, lmsDossiers, lmsPieces, lmsPublications, personnes } from '@/db/schema';
import { LECTURE, lirePartages, noeudsEtPartages, TOUT, type Droits, type NoeudPartage } from '@/lib/lms/fichiers';
import { estVisible, partageDe, partagesDeLAuteur, principaux, type Contexte } from '@/lib/lms/publications';
import { enLecture } from '@/lib/lms/archives';
import { DOSSIER_DU_CAHIER } from '@/lib/lms/cahier-pieces';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { adressesDuSujet, partageVoulu } from '@/lib/sis/tipe-dossiers';
import { partageDesRacines } from '@/lib/taches/racine-partagee';
import { CLE_RACINE as RACINE_DES_PROGRAMMES } from '@/lib/taches/programmes-dans-fichiers';
import { CLE_RACINE as RACINE_DES_TEMOIGNAGES } from '@/lib/lms/temoignages';
import { CLE_RACINE as RACINE_DES_SUJETS } from '@/lib/lms/sujets';
import { CLE_A_RANGER } from '@/lib/taches/ranger-a-part';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { comparer, memePartage, type Ecart, type Mode } from '@/lib/partages/comparer';

/**
 * **Le relevé des partages du Drive du centre** (0.42, lots 5 et 6) — pour
 * chaque nœud que la base explique, le partage que sa règle veut, comparé à
 * celui qui est posé ; pour les autres nœuds partagés, s'ils ont recopié
 * celui de leur parent (ce que Stalwart fait à la création), ou si rien ne
 * les explique. **Il lit, il n'écrit rien** : la tâche `partages` répare.
 *
 * Les règles sont celles des écrivains, appelées telles quelles : le
 * partage d'une publication (`partageDe`), d'une archive (`enLecture`), d'un
 * dossier TIPE (`partageVoulu`), d'une racine du Mur (`partageDesRacines`) ;
 * les dossiers que l'arborescence pose ; `Colles` ouvert à la direction, et
 * ce que le colleur y dépose ; le cahier de textes ; les racines du compte
 * des tâches.
 */

export interface Constat {
  noeud: string;
  chemin: string;
  regle: string;
  /** Chez son auteur (0.42, lot 10.4) : le compte du nœud, et l'auteur au nom de qui le lire et le réparer. */
  compte?: string;
  au?: string;
  /** Ce que la règle veut, et ce qui est posé : de quoi réparer. */
  voulu: Record<string, Droits>;
  pose: Record<string, Droits>;
  ecart: Ecart | null;
  erreur?: string;
}

export interface Releve {
  noeuds: number;
  partages: number;
  constats: Constat[];
  recopies: number;
  sansRegle: Array<{ noeud: string; chemin: string; partage: Record<string, Droits> }>;
  incomplet: boolean;
}

/** Le chemin d'un nœud, depuis la racine du compte. */
function cheminsDe(noeuds: NoeudPartage[]): (id: string) => string {
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  const memo = new Map<string, string>();
  const chemin = (id: string): string => {
    const connu = memo.get(id);
    if (connu !== undefined) return connu;
    const n = parId.get(id);
    const c = !n ? `?${id}` : n.parentId ? `${chemin(n.parentId)}/${n.name}` : n.name;
    memo.set(id, c);
    return c;
  };
  return chemin;
}

/** Un nœud et tout ce qu'il contient, dossiers seuls si `dossiers`. */
function sousArbre(noeuds: NoeudPartage[], racine: string, dossiers = false): string[] {
  const enfants = new Map<string, NoeudPartage[]>();
  for (const n of noeuds) if (n.parentId) enfants.set(n.parentId, [...(enfants.get(n.parentId) ?? []), n]);
  const ids = [racine];
  for (let i = 0; i < ids.length; i++) for (const n of enfants.get(ids[i]) ?? []) if (!dossiers || !n.blobId) ids.push(n.id);
  return ids;
}

export async function releverLesPartages(ctx: Contexte, journal: (ligne: string) => void): Promise<Releve> {
  const { noeuds, incomplete } = await noeudsEtPartages(ctx.creds, ctx.lmsId);
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  const chemin = cheminsDe(noeuds);
  const constats: Constat[] = [];
  const expliques = new Set<string>();

  const constater = (noeud: string, regle: string, voulu: Record<string, Droits>, mode: Mode) => {
    const n = parId.get(noeud);
    if (!n || expliques.has(noeud)) return;
    expliques.add(noeud);
    constats.push({ noeud, chemin: chemin(noeud), regle, voulu, pose: n.shareWith ?? {}, ecart: comparer(voulu, n.shareWith, mode) });
  };
  const echouer = (noeud: string, regle: string, error: unknown) => {
    if (!parId.has(noeud)) return;
    expliques.add(noeud);
    constats.push({ noeud, chemin: chemin(noeud), regle, voulu: {}, pose: {}, ecart: null, erreur: error instanceof Error ? error.message : String(error) });
  };

  const direction = `${GROUPE_DIRECTION}@${ctx.domaine}`;
  const moi = ctx.creds.username.toLowerCase();

  // Les publications et leurs pièces : la règle de `partageDe`, rabattue en lecture pour une archive.
  const publications = await ctx.base.select().from(lmsPublications).where(isNotNull(lmsPublications.dossier));
  const pieces = publications.length
    ? await ctx.base.select({ publicationId: lmsPieces.publicationId, noeud: lmsPieces.noeud }).from(lmsPieces).where(inArray(lmsPieces.publicationId, publications.map((p) => p.id)))
    : [];
  for (const pub of publications) {
    // Chez son auteur (0.42, lot 10.3), son dossier n'est pas dans `lms` : le relevé l'y suivra en 10.4.
    if (pub.compte) continue;
    const dossier = pub.dossier as string;
    try {
      const archive = !!pub.partageArchiveLe;
      const { shareWith: voulu } = await partageDe(ctx, pub, estVisible(pub));
      // Ce que l'auteur a partagé lui-même dans Files compte comme voulu (0.42, lot 8).
      const duDossier = { ...partagesDeLAuteur(parId.get(dossier)?.shareWith ?? {}, pub.partagePose ?? null), ...voulu };
      const { shareWith: desPieces } = await partageDe(ctx, pub, false);
      constater(dossier, archive ? 'archive' : 'publication', archive ? enLecture(duDossier) : duDossier, 'exact');
      for (const p of pieces.filter((x) => x.publicationId === pub.id)) constater(p.noeud, archive ? 'pièce d’archive' : 'pièce', archive ? enLecture(desPieces) : desPieces, 'exact');
    } catch (error) {
      echouer(dossier, 'publication', error);
    }
  }

  // Chez leur auteur (0.42, lot 10.4) : le dossier et ses pièces, lus par identifiant, en son nom — rien d'autre de ses fichiers.
  for (const pub of publications.filter((p) => p.compte)) {
    const dossier = pub.dossier as string;
    const compte = pub.compte as string;
    try {
      const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(pub.auteur, 'lms-partages')).jeton}`, username: pub.auteur, hasSessionCookie: false, slot: 0, trusted: true };
      const siennes = pieces.filter((x) => x.publicationId === pub.id).map((x) => x.noeud);
      const poses = await lirePartages(creds, compte, [dossier, ...siennes]);
      const { shareWith: voulu } = await partageDe(ctx, pub, estVisible(pub));
      const { shareWith: desPieces } = await partageDe(ctx, pub, false);
      const archive = !!pub.partageArchiveLe;
      const duDossier = { ...partagesDeLAuteur(poses.get(dossier) ?? {}, pub.partagePose ?? null), ...voulu };
      const chemin = `${pub.auteur.split('@')[0]} · ${pub.titre}`;
      const noter = (noeud: string, regle: string, v: Record<string, Droits>) => {
        if (!poses.has(noeud)) return;
        const pose = poses.get(noeud) ?? {};
        constats.push({ noeud, chemin: noeud === dossier ? chemin : `${chemin} / pièce`, regle, compte, au: pub.auteur, voulu: v, pose, ecart: comparer(v, pose, 'exact') });
      };
      noter(dossier, archive ? 'archive' : 'publication', archive ? enLecture(duDossier) : duDossier);
      for (const n of siennes) noter(n, archive ? 'pièce d’archive' : 'pièce', archive ? enLecture(desPieces) : desPieces);
    } catch (error) {
      constats.push({ noeud: dossier, chemin: `${pub.auteur.split('@')[0]} · ${pub.titre}`, regle: 'publication', compte, voulu: {}, pose: {}, ecart: null, erreur: error instanceof Error ? error.message : String(error) });
    }
  }

  // Une publication à la corbeille : son dossier et ses pièces, à son auteur seul (0.42, lot 8).
  for (const c of await ctx.base.select().from(lmsCorbeille)) {
    if (!c.dossier) continue;
    try {
      const proprietaires = [c.auteur, ...(c.espace ? [`${c.espace}@${ctx.domaine}`] : [])];
      const ids = await principaux(ctx.creds, proprietaires);
      const aLui = Object.fromEntries(proprietaires.map((a) => ids.get(a.toLowerCase())).filter((x): x is string => !!x).map((x) => [x, TOUT]));
      constater(c.dossier, 'corbeille', aLui, 'exact');
      for (const p of (c.contenu.lms_pieces ?? []) as Array<{ noeud?: string }>) if (p.noeud) constater(p.noeud, 'corbeille', aLui, 'exact');
    } catch (error) {
      echouer(c.dossier, 'corbeille', error);
    }
  }

  // Les dossiers que l'arborescence et les tâches retiennent.
  const retenus = await ctx.base.select().from(lmsDossiers);
  const adresses = new Set<string>([moi, direction]);
  for (const { cle } of retenus) {
    const [genre, reste] = [cle.split(':')[0], cle.slice(cle.indexOf(':') + 1)];
    if (genre === 'professeur') adresses.add(reste.toLowerCase());
    if (genre === 'espace' || genre === 'porte') adresses.add(`${reste}@${ctx.domaine}`.toLowerCase());
  }
  const ids = await principaux(ctx.creds, [...adresses]);
  const id = (adresse: string) => ids.get(adresse.toLowerCase());
  const idDirection = id(direction);

  const espaces: Array<{ racine: string; groupe: string }> = [];
  for (const { cle, noeud } of retenus) {
    const genre = cle.split(':')[0];
    const reste = cle.slice(genre.length + 1);
    try {
      if (genre === 'professeur') {
        const prof = id(reste);
        if (prof) constater(noeud, 'dossier de professeur', { [prof]: TOUT }, 'exact');
        // `Colles` et ses dossiers, ouverts à la direction (0.20.8).
        const colles = noeuds.find((n) => n.parentId === noeud && n.name === 'Colles' && !n.blobId);
        if (colles && idDirection) for (const d of sousArbre(noeuds, colles.id, true)) constater(d, 'colles', { [idDirection]: LECTURE }, 'inclus');
        // Ce qu'un colleur y dépose est à lui ; la direction le lit par le dossier (0.22.13 a retiré les élèves).
        if (colles && prof) for (const f of sousArbre(noeuds, colles.id).filter((x) => parId.get(x)?.blobId)) constater(f, 'dépôt de colle', { [prof]: TOUT }, 'inclus');
        // Le cahier de textes de chaque classe : le professeur et la direction.
        if (prof && idDirection)
          for (const matiere of noeuds.filter((n) => n.parentId === noeud && !n.blobId))
            for (const cahier of noeuds.filter((n) => n.parentId === matiere.id && n.name === DOSSIER_DU_CAHIER))
              for (const classe of noeuds.filter((n) => n.parentId === cahier.id && !n.blobId)) constater(classe.id, 'cahier de textes', { [prof]: TOUT, [idDirection]: LECTURE }, 'exact');
      } else if (genre === 'espace') {
        const groupe = id(`${reste}@${ctx.domaine}`);
        if (groupe) constater(noeud, 'espace commun', { [groupe]: TOUT }, 'exact');
        // Ce que l'équipe y range hors des publications : à elle (0.42, § 2.3) ; le reste du partage est le sien.
        if (groupe) espaces.push({ racine: noeud, groupe });
      } else if (genre === 'porte') {
        // Une porte posée n'est plus touchée (0.21) : son titulaire est qui l'a posée ; le groupe y lit.
        const groupe = id(`${reste}@${ctx.domaine}`);
        if (groupe) constater(noeud, 'porte', { [groupe]: LECTURE }, 'inclus');
      } else if (genre === 'tipe') {
        const [adresse, annee] = [reste.slice(0, reste.lastIndexOf(':')), reste.slice(reste.lastIndexOf(':') + 1)];
        const [eleve] = await ctx.base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
        const qui = eleve ? await adressesDuSujet(ctx.base, eleve.id, annee) : null;
        if (qui) {
          const voulu = await partageVoulu(ctx, qui.eleve, qui.encadrant);
          for (const d of sousArbre(noeuds, noeud)) constater(d, 'TIPE', voulu, 'exact');
        }
      } else if (cle === 'mur-fichiers:racine' || cle.startsWith('blog:racine:') || cle === CLE_A_RANGER) {
        // `Mur`, `Articles`, `Tutoriels` : au compte des tâches, qui seul y écrit (0.66, 0.36.2).
        const titulaire = id(moi);
        if (titulaire) constater(noeud, 'racine du compte des tâches', { [titulaire]: TOUT }, 'exact');
      } else if (cle === RACINE_DES_PROGRAMMES || cle === RACINE_DES_TEMOIGNAGES || cle === RACINE_DES_SUJETS) {
        constater(noeud, 'racine du Mur', await partageDesRacines({ creds: ctx.creds, journal }), 'inclus');
      }
    } catch (error) {
      echouer(noeud, genre, error);
    }
  }

  for (const e of espaces) for (const d of sousArbre(noeuds, e.racine)) if (parId.get(d)?.shareWith && Object.keys(parId.get(d)?.shareWith ?? {}).length) constater(d, 'contenu d’un espace commun', { [e.groupe]: TOUT }, 'inclus');

  // Le reste : recopié du parent, ou sans règle.
  let recopies = 0;
  const sansRegle: Releve['sansRegle'] = [];
  for (const n of noeuds) {
    if (expliques.has(n.id) || !n.shareWith || !Object.keys(n.shareWith).length) continue;
    const parent = n.parentId ? parId.get(n.parentId) : null;
    if (parent && memePartage(n.shareWith, parent.shareWith)) recopies++;
    else sansRegle.push({ noeud: n.id, chemin: chemin(n.id), partage: n.shareWith });
  }

  return {
    noeuds: noeuds.length,
    partages: noeuds.filter((n) => n.shareWith && Object.keys(n.shareWith).length).length,
    constats,
    recopies,
    sansRegle,
    incomplet: incomplete
  };
}
