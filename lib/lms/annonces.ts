import { and, desc, eq, inArray, isNotNull, isNull, notInArray, or, sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import {
  affectations,
  classes,
  cohortes as lesCohortes,
  cohortesAnimateurs,
  cohortesMembres,
  inscriptions,
  lmsAnnonces,
  lmsAnnoncesClasses,
  lmsAnnoncesCohortes,
  lmsAnnoncesPersonnes,
  lmsPublications,
  matieres,
  personnes,
  type OrigineDAnnonce
} from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le mur** (chantier 0.34) — qui lit une annonce, qui la commente, qui la
 * modère (plan § 2, § 5, § 9).
 *
 * - **lire** : le superStaff (et l'administration applicative, `consulter_tout`),
 *   tout ; l'auteur, les siennes ; les autres, ce qui leur est adressé — leur
 *   classe, une activité dont ils sont membres ou animateurs, leur nom ;
 * - **écrire** : qui lit — le superStaff compris (Sadik, 11 oct.) ;
 * - **modérer** : l'auteur, lui seul ;
 * - **retirer** : qui tient le Mur. Ce qui paraît au Mur est à la plateforme
 *   et ne se retire plus par son auteur (Sadik, 7 nov. — 0.34.6) ; l'annonce
 *   d'une publication ou d'une activité suit le LMS, que son auteur garde.
 *
 * Une annonce retirée quitte le Flux, son fil avec : personne ne la lit plus.
 */
export interface Lecteur {
  adresse: string;
  tout: boolean;
  /** Les classes où il est inscrit, toutes années : une classe est d'une année. */
  classes: Set<string>;
  /** Les activités dont il est membre, ou qu'il forme ou anime. */
  cohortes: Set<string>;
  personneId: string | null;
  /** Le superStaff (`tenir_le_mur`, 0.34.3) : il épingle, il retire toute annonce. */
  tenir?: boolean;
}

export interface PublicDAnnonce {
  auteur: string;
  retireeLe: Date | null;
  classes: string[];
  cohortes: string[];
  personnes: string[];
  /** L'annonce d'une publication que l'auteur a fermée à la direction (0.20.7). */
  fermeeALaDirection?: boolean;
}

export interface DroitsSurLAnnonce {
  lire: boolean;
  ecrire: boolean;
  moderer: boolean;
}

export function droitsSurLAnnonce(lecteur: Lecteur, annonce: PublicDAnnonce): DroitsSurLAnnonce {
  if (annonce.retireeLe) return { lire: false, ecrire: false, moderer: false };
  const auteur = annonce.auteur === lecteur.adresse;
  const lire =
    (lecteur.tout && !annonce.fermeeALaDirection) ||
    auteur ||
    annonce.classes.some((c) => lecteur.classes.has(c)) ||
    annonce.cohortes.some((k) => lecteur.cohortes.has(k)) ||
    (!!lecteur.personneId && annonce.personnes.includes(lecteur.personneId));
  return { lire, ecrire: lire, moderer: lire && auteur };
}

/** Ce qu'un auteur modifie : ce qu'il a écrit lui-même (0.34.3, plan § 2). */
export const ORIGINES_MODIFIABLES: readonly OrigineDAnnonce[] = ['libre', 'cours'];

/**
 * **Le courrier d'une annonce** (0.34.5) : son titre et le lien de sa page,
 * jamais son texte (Sadik, 14 oct. 2026). Une annonce partie par erreur se
 * corrige ou se retire sur sa page ; un texte parti par courrier, non. Pur.
 */
export const courrierDAnnonce = (titre: string, lien: string): { sujet: string; corps: string } => ({ sujet: titre, corps: `${titre}\n\n${lien}` });

/** La page d'une annonce, depuis l'origine du socle. */
export const pageDeLAnnonce = (origine: string, id: string): string => `${origine}/mur/annonces/${id}`;

export interface GestesSurLAnnonce {
  modifier: boolean;
  retirer: boolean;
  epingler: boolean;
}

/**
 * **Le menu d'une annonce** (0.34.3) : *Modifier* à son auteur, d'une
 * annonce qu'il a écrite ; *Retirer* à qui tient le Mur, et à l'auteur de
 * l'annonce d'une publication ou d'une activité (0.34.6) ;
 * *Épingler* au superStaff. Rien de ce qu'on ne lit pas. Pur.
 */
export function gestesSurLAnnonce(lecteur: Lecteur, annonce: PublicDAnnonce & { origine: OrigineDAnnonce }): GestesSurLAnnonce {
  const { lire } = droitsSurLAnnonce(lecteur, annonce);
  const auteur = annonce.auteur === lecteur.adresse;
  return {
    modifier: lire && auteur && ORIGINES_MODIFIABLES.includes(annonce.origine),
    retirer: lire && (!!lecteur.tenir || (auteur && !ORIGINES_MODIFIABLES.includes(annonce.origine))),
    epingler: lire && !!lecteur.tenir
  };
}

/** Hors l'annonce d'une publication que l'auteur a fermée à la direction (0.20.7). */
function ouvertesALaDirection(base: Base): SQL | undefined {
  return or(
    isNull(lmsAnnonces.publicationId),
    notInArray(lmsAnnonces.publicationId, base.select({ id: lmsPublications.id }).from(lmsPublications).where(eq(lmsPublications.directionAccede, false)))
  );
}

/**
 * **La condition de lecture, en SQL** — la même que `droitsSurLAnnonce`, pour
 * ne lire en base que ce qui se montre. Le superStaff lit tout ce qui lui est
 * ouvert, et ce qu'il atteint à un autre titre.
 */
function lisiblesPar(base: Base, lecteur: Lecteur): SQL | undefined {
  const voies: SQL[] = [eq(lmsAnnonces.auteur, lecteur.adresse)];
  if (lecteur.tout) voies.push(ouvertesALaDirection(base) as SQL);
  if (lecteur.classes.size) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesClasses.annonceId }).from(lmsAnnoncesClasses).where(inArray(lmsAnnoncesClasses.classeId, [...lecteur.classes]))
      )
    );
  }
  if (lecteur.cohortes.size) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesCohortes.annonceId }).from(lmsAnnoncesCohortes).where(inArray(lmsAnnoncesCohortes.cohorteId, [...lecteur.cohortes]))
      )
    );
  }
  if (lecteur.personneId) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesPersonnes.annonceId }).from(lmsAnnoncesPersonnes).where(eq(lmsAnnoncesPersonnes.personneId, lecteur.personneId))
      )
    );
  }
  return or(...voies);
}

/** Une publication retirée emporte son annonce : le lien ne mènerait à rien. */
function sansPublicationRetiree(base: Base): SQL | undefined {
  return or(
    isNull(lmsAnnonces.publicationId),
    notInArray(lmsAnnonces.publicationId, base.select({ id: lmsPublications.id }).from(lmsPublications).where(isNotNull(lmsPublications.retireeLe)))
  );
}

export type Annonce = typeof lmsAnnonces.$inferSelect & { classes: string[]; cohortes: string[]; personnes: string[]; fermeeALaDirection?: boolean };

/** Le public de quelques annonces, lu d'un coup. */
export async function publicsDe(base: Base, ids: string[]): Promise<Map<string, Pick<Annonce, 'classes' | 'cohortes' | 'personnes'>>> {
  const publics = new Map(ids.map((id) => [id, { classes: [] as string[], cohortes: [] as string[], personnes: [] as string[] }]));
  if (!ids.length) return publics;
  const [c, k, p] = await Promise.all([
    base.select().from(lmsAnnoncesClasses).where(inArray(lmsAnnoncesClasses.annonceId, ids)),
    base.select().from(lmsAnnoncesCohortes).where(inArray(lmsAnnoncesCohortes.annonceId, ids)),
    base.select().from(lmsAnnoncesPersonnes).where(inArray(lmsAnnoncesPersonnes.annonceId, ids))
  ]);
  for (const l of c) publics.get(l.annonceId)?.classes.push(l.classeId);
  for (const l of k) publics.get(l.annonceId)?.cohortes.push(l.cohorteId);
  for (const l of p) publics.get(l.annonceId)?.personnes.push(l.personneId);
  return publics;
}

/**
 * **La recherche** (0.34.1) : chaque mot tapé, un début de mot, tous requis —
 * « trigo form » ; `null` sans mot. Seuls lettres et chiffres passent. Pur.
 */
export function requeteDeRecherche(texte: string): string | null {
  const mots = texte.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return mots.length ? mots.slice(0, 12).map((m) => `${m}:*`).join(' & ') : null;
}

/**
 * Le texte d'une annonce tel que la carte le montre — le sien, ou celui de la
 * publication, le nom de l'activité qu'elle annonce —, en français, sans
 * accents (migration 0129).
 */
function trouveePar(requete: string): SQL {
  // Des mots vides seuls (« le », « de ») ne cherchent rien : la requête s'ignore.
  return sql`(numnode(to_tsquery('francais_sans_accents', ${requete})) = 0 OR to_tsvector('francais_sans_accents', concat_ws(' ', ${lmsAnnonces.titre}, ${lmsAnnonces.texte},
    (SELECT concat_ws(' ', ${lmsPublications.titre}, ${lmsPublications.description}) FROM ${lmsPublications} WHERE ${lmsPublications.id} = ${lmsAnnonces.publicationId}),
    (SELECT ${lesCohortes.nom} FROM ${lesCohortes} WHERE ${lesCohortes.id} = ${lmsAnnonces.cohorteId})))
    @@ to_tsquery('francais_sans_accents', ${requete}))`;
}

/** Ce que l'écran demande en plus de l'année : les mots, les annonces que le filtre retient. */
export interface Tri {
  requete?: string | null;
  /** Les annonces que le filtre retient ; absent, pas de filtre. */
  ids?: string[];
}

/**
 * **Les annonces** d'un lecteur, pour une année : les épinglées en tête, la
 * plus récemment épinglée d'abord (0.34.3), puis la plus récente, par
 * pages. Par rang, non par instant : la base garde la microseconde, le
 * navigateur la milliseconde, et un curseur d'instant perdrait des lignes.
 */
export async function lireLeFlux(base: Base, lecteur: Lecteur, annee: string, depuis: number, limite: number, tri: Tri = {}): Promise<Annonce[]> {
  if (tri.ids && !tri.ids.length) return [];
  const lignes = await base
    .select()
    .from(lmsAnnonces)
    .where(
      and(
        eq(lmsAnnonces.annee, annee),
        isNull(lmsAnnonces.retireeLe),
        sansPublicationRetiree(base),
        lisiblesPar(base, lecteur),
        tri.ids ? inArray(lmsAnnonces.id, tri.ids) : undefined,
        tri.requete ? trouveePar(tri.requete) : undefined
      )
    )
    .orderBy(sql`${lmsAnnonces.epingleeLe} DESC NULLS LAST`, desc(lmsAnnonces.emiseLe), desc(lmsAnnonces.id))
    .offset(depuis)
    .limit(limite);
  const publics = await publicsDe(
    base,
    lignes.map((l) => l.id)
  );
  return lignes.map((l) => ({ ...l, ...(publics.get(l.id) ?? { classes: [], cohortes: [], personnes: [] }) }));
}

/** **Le filtre du mur** (0.34.1) : trois critères, cumulables. */
export const CRITERES_DU_MUR = ['matiere', 'classe', 'auteur'] as const;
export type CritereDuMur = (typeof CRITERES_DU_MUR)[number];
export type Facettes = Record<CritereDuMur, string[]>;

/**
 * **Les valeurs du filtre**, annonce par annonce, pour ce que le lecteur lit
 * cette année (plan § 3) :
 *
 * - la **matière** du cours ou de la publication annoncés ; d'une annonce
 *   libre, celles que son auteur enseigne cette année ;
 * - les **classes** du public, et celles des élèves nommés ;
 * - l'**auteur**.
 *
 * En noms, comme l'écran les propose.
 */
export async function facettesDuMur(base: Base, lecteur: Lecteur, annee: string): Promise<Map<string, Facettes>> {
  const lignes = await base
    .select({ id: lmsAnnonces.id, auteur: lmsAnnonces.auteur, origine: lmsAnnonces.origine, matiereId: lmsAnnonces.matiereId, publicationId: lmsAnnonces.publicationId })
    .from(lmsAnnonces)
    .where(and(eq(lmsAnnonces.annee, annee), isNull(lmsAnnonces.retireeLe), sansPublicationRetiree(base), lisiblesPar(base, lecteur)));
  const facettes = new Map<string, Facettes>();
  if (!lignes.length) return facettes;

  const publics = await publicsDe(
    base,
    lignes.map((l) => l.id)
  );
  const auteurs = [...new Set(lignes.map((l) => l.auteur.toLowerCase()))];
  const nommes = [...new Set([...publics.values()].flatMap((p) => p.personnes))];
  const lesPublications = [...new Set(lignes.map((l) => l.publicationId).filter((p): p is string => !!p))];
  const [lesAuteurs, enseigne, classesDesNommes, matiereDesPublications] = await Promise.all([
    base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(sql`lower(${personnes.email})`, auteurs)),
    base
      .select({ email: personnes.email, matiereId: affectations.matiereId })
      .from(affectations)
      .innerJoin(personnes, eq(personnes.id, affectations.personneId))
      .innerJoin(classes, eq(classes.id, affectations.classeId))
      .where(and(eq(classes.annee, annee), inArray(sql`lower(${personnes.email})`, auteurs))),
    nommes.length
      ? base
          .select({ personneId: inscriptions.personneId, classeId: inscriptions.classeId })
          .from(inscriptions)
          .where(and(inArray(inscriptions.personneId, nommes), eq(inscriptions.annee, annee)))
      : [],
    lesPublications.length ? base.select({ id: lmsPublications.id, matiereId: lmsPublications.matiereId }).from(lmsPublications).where(inArray(lmsPublications.id, lesPublications)) : []
  ]);

  const matiereDe = new Map(matiereDesPublications.map((p) => [p.id, p.matiereId]));
  const enseigneDe = new Map<string, string[]>();
  for (const e of enseigne) if (e.matiereId) enseigneDe.set(e.email.toLowerCase(), [...(enseigneDe.get(e.email.toLowerCase()) ?? []), e.matiereId]);
  const classesDe = new Map<string, string[]>();
  for (const i of classesDesNommes) classesDe.set(i.personneId, [...(classesDe.get(i.personneId) ?? []), i.classeId]);

  const parAnnonce = lignes.map((l) => {
    const pub = publics.get(l.id) ?? { classes: [], cohortes: [], personnes: [] };
    const matiere = l.matiereId ?? (l.publicationId ? matiereDe.get(l.publicationId) : null);
    return {
      id: l.id,
      auteur: l.auteur.toLowerCase(),
      matieres: matiere ? [matiere] : l.origine === 'libre' ? (enseigneDe.get(l.auteur.toLowerCase()) ?? []) : [],
      classes: [...pub.classes, ...pub.personnes.flatMap((p) => classesDe.get(p) ?? [])]
    };
  });

  const idsMatieres = [...new Set(parAnnonce.flatMap((a) => a.matieres))];
  const idsClasses = [...new Set(parAnnonce.flatMap((a) => a.classes))];
  const [nomsMatieres, nomsClasses] = await Promise.all([
    idsMatieres.length ? base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(inArray(matieres.id, idsMatieres)) : [],
    idsClasses.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, idsClasses)) : []
  ]);
  const matiere = new Map(nomsMatieres.map((m) => [m.id, m.nom]));
  const classe = new Map(nomsClasses.map((c) => [c.id, c.nom]));
  const auteur = new Map(lesAuteurs.map((a) => [a.email.toLowerCase(), nomAffiche(a.prenom, a.nom)]));

  for (const a of parAnnonce) {
    facettes.set(a.id, {
      matiere: [...new Set(a.matieres.map((m) => matiere.get(m) ?? m))],
      classe: [...new Set(a.classes.map((c) => classe.get(c) ?? c))],
      auteur: [auteur.get(a.auteur) ?? a.auteur]
    });
  }
  return facettes;
}

export interface FiltreDuMur {
  critere: CritereDuMur;
  valeur: string;
}

/** `critere:valeur`, tels que l'écran les envoie ; un critère inconnu est ignoré. Pur. */
export function lireLesFiltresDuMur(brut: string[]): FiltreDuMur[] {
  return brut.flatMap((f) => {
    const i = f.indexOf(':');
    const critere = f.slice(0, i) as CritereDuMur;
    return i > 0 && CRITERES_DU_MUR.includes(critere) ? [{ critere, valeur: f.slice(i + 1) }] : [];
  });
}

/** Deux critères se cumulent ; deux valeurs d'un critère s'additionnent. Pur. */
export function retenueParLeFiltre(facettes: Facettes, filtres: FiltreDuMur[]): boolean {
  const parCritere = new Map<CritereDuMur, string[]>();
  for (const f of filtres) parCritere.set(f.critere, [...(parCritere.get(f.critere) ?? []), f.valeur]);
  return [...parCritere].every(([critere, valeurs]) => facettes[critere].some((v) => valeurs.includes(v)));
}

/** Les valeurs que le filtre propose : une fois chacune, rangées. Pur. */
export function valeursDuFiltre(facettes: Iterable<Facettes>): FiltreDuMur[] {
  const vues = new Map<string, FiltreDuMur>();
  for (const f of facettes) for (const critere of CRITERES_DU_MUR) for (const valeur of f[critere]) vues.set(`${critere}|${valeur}`, { critere, valeur });
  return [...vues.values()].sort((a, b) => a.critere.localeCompare(b.critere) || a.valeur.localeCompare(b.valeur, 'fr', { numeric: true }));
}

/** Une annonce et son public ; `null` si elle n'existe pas. */
export async function lireLAnnonce(base: Base, id: string): Promise<Annonce | null> {
  const [ligne] = await base.select().from(lmsAnnonces).where(eq(lmsAnnonces.id, id)).limit(1);
  if (!ligne) return null;
  const [publics, [publication]] = await Promise.all([
    publicsDe(base, [id]),
    ligne.publicationId
      ? base.select({ directionAccede: lmsPublications.directionAccede }).from(lmsPublications).where(eq(lmsPublications.id, ligne.publicationId)).limit(1)
      : Promise.resolve([])
  ]);
  return { ...ligne, ...(publics.get(id) ?? { classes: [], cohortes: [], personnes: [] }), fermeeALaDirection: publication ? !publication.directionAccede : false };
}

/**
 * **Le lien d'une annonce**, vu par qui la lit : le cours, la publication,
 * l'activité qu'elle annonce — par sa classe ou son activité à lui quand il
 * en a une, sinon la première du public. Une annonce libre n'a pas de lien.
 */
export function lienDeLAnnonce(
  annonce: Pick<Annonce, 'origine' | 'matiereId' | 'publicationId' | 'cohorteId' | 'classes' | 'cohortes'>,
  lecteur: Pick<Lecteur, 'classes' | 'cohortes'>
): string | null {
  const classe = annonce.classes.find((c) => lecteur.classes.has(c)) ?? annonce.classes[0];
  const activite = annonce.cohortes.find((k) => lecteur.cohortes.has(k)) ?? annonce.cohortes[0];
  const cours = classe && annonce.matiereId ? `/lms/cours/${classe}/${annonce.matiereId}` : null;
  switch (annonce.origine) {
    case 'cours':
      return cours;
    case 'activite':
      return annonce.cohorteId ? `/lms/activite/${annonce.cohorteId}` : null;
    case 'publication': {
      if (!annonce.publicationId) return null;
      const porte = activite && !(classe && lecteur.classes.has(classe)) ? `/lms/activite/${activite}` : cours;
      return porte ? `${porte}/p/${annonce.publicationId}` : null;
    }
    default:
      return null;
  }
}

/**
 * **Le public retenu** (plan § 2) : une classe dont tous les élèves sont
 * cochés reste une classe ; d'une classe cochée en partie, ses élèves cochés
 * un à un. Un élève coché hors des classes cochées ne compte pas. Pur.
 */
export function publicRetenu(
  classeIds: string[],
  eleves: string[],
  inscritsParClasse: Map<string, string[]>
): { classes: string[]; personnes: string[] } {
  const coches = new Set(eleves);
  const classes: string[] = [];
  const nommes = new Set<string>();
  for (const c of new Set(classeIds)) {
    const inscrits = inscritsParClasse.get(c) ?? [];
    if (inscrits.length && inscrits.every((e) => coches.has(e))) classes.push(c);
    else for (const e of inscrits) if (coches.has(e)) nommes.add(e);
  }
  return { classes, personnes: [...nommes] };
}

export interface Emission {
  auteur: string;
  annee: string;
  origine: OrigineDAnnonce;
  titre?: string | null;
  texte?: string | null;
  matiereId?: string | null;
  publicationId?: string | null;
  cohorteId?: string | null;
  classes: string[];
  cohortes: string[];
  personnes: string[];
}

/** **Émettre une annonce** : elle et son public, d'un seul geste. */
export async function emettre(base: Base, e: Emission): Promise<string> {
  const id = crypto.randomUUID();
  await base.transaction(async (tx) => {
    await tx.insert(lmsAnnonces).values({
      id,
      auteur: e.auteur,
      annee: e.annee,
      origine: e.origine,
      titre: e.titre ?? null,
      texte: e.texte ?? null,
      matiereId: e.matiereId ?? null,
      publicationId: e.publicationId ?? null,
      cohorteId: e.cohorteId ?? null
    });
    const classes = [...new Set(e.classes)];
    const cohortes = [...new Set(e.cohortes)];
    const nommes = [...new Set(e.personnes)];
    if (classes.length) await tx.insert(lmsAnnoncesClasses).values(classes.map((classeId) => ({ annonceId: id, classeId })));
    if (cohortes.length) await tx.insert(lmsAnnoncesCohortes).values(cohortes.map((cohorteId) => ({ annonceId: id, cohorteId })));
    if (nommes.length) await tx.insert(lmsAnnoncesPersonnes).values(nommes.map((personneId) => ({ annonceId: id, personneId })));
  });
  return id;
}

/** **Remplacer le public** d'une annonce modifiée (0.34.3), d'un seul geste. */
export async function remplacerLePublic(base: Base, id: string, pub: Pick<Annonce, 'classes' | 'cohortes' | 'personnes'>): Promise<void> {
  await base.transaction(async (tx) => {
    await tx.delete(lmsAnnoncesClasses).where(eq(lmsAnnoncesClasses.annonceId, id));
    await tx.delete(lmsAnnoncesCohortes).where(eq(lmsAnnoncesCohortes.annonceId, id));
    await tx.delete(lmsAnnoncesPersonnes).where(eq(lmsAnnoncesPersonnes.annonceId, id));
    const classes = [...new Set(pub.classes)];
    const cohortes = [...new Set(pub.cohortes)];
    const nommes = [...new Set(pub.personnes)];
    if (classes.length) await tx.insert(lmsAnnoncesClasses).values(classes.map((classeId) => ({ annonceId: id, classeId })));
    if (cohortes.length) await tx.insert(lmsAnnoncesCohortes).values(cohortes.map((cohorteId) => ({ annonceId: id, cohorteId })));
    if (nommes.length) await tx.insert(lmsAnnoncesPersonnes).values(nommes.map((personneId) => ({ annonceId: id, personneId })));
  });
}

/** Les adresses d'un public : les inscrits des classes, membres et animateurs des activités, les nommés. */
export async function adressesDuPublic(base: Base, pub: Pick<Annonce, 'classes' | 'cohortes' | 'personnes'>): Promise<string[]> {
  const [parClasse, parMembre, parAnimateur, parNom] = await Promise.all([
    pub.classes.length
      ? base.select({ email: personnes.email }).from(inscriptions).innerJoin(personnes, eq(personnes.id, inscriptions.personneId)).where(inArray(inscriptions.classeId, pub.classes))
      : [],
    pub.cohortes.length
      ? base.select({ email: personnes.email }).from(cohortesMembres).innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId)).where(inArray(cohortesMembres.cohorteId, pub.cohortes))
      : [],
    pub.cohortes.length
      ? base
          .select({ email: personnes.email })
          .from(cohortesAnimateurs)
          .innerJoin(personnes, eq(personnes.id, cohortesAnimateurs.personneId))
          .where(inArray(cohortesAnimateurs.cohorteId, pub.cohortes))
      : [],
    pub.personnes.length ? base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, pub.personnes)) : []
  ]);
  return [...new Set([...parClasse, ...parMembre, ...parAnimateur, ...parNom].map((l) => l.email.toLowerCase()))];
}
