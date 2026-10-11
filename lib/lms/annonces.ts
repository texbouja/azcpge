import { and, desc, eq, inArray, isNull, or, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import {
  cohortesAnimateurs,
  cohortesMembres,
  inscriptions,
  lmsAnnonces,
  lmsAnnoncesClasses,
  lmsAnnoncesCohortes,
  lmsAnnoncesPersonnes,
  personnes,
  type OrigineDAnnonce
} from '@/db/schema';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le mur** (chantier 0.34) — qui lit une annonce, qui la commente, qui la
 * modère (plan § 2, § 5, § 9).
 *
 * - **lire** : le superStaff (et l'administration applicative, `consulter_tout`),
 *   tout ; l'auteur, les siennes ; les autres, ce qui leur est adressé — leur
 *   classe, une activité dont ils sont membres ou animateurs, leur nom ;
 * - **écrire** : qui lit — le superStaff compris (Sadik, 11 oct.) ;
 * - **modérer**, **retirer** : l'auteur, lui seul.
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
}

export interface PublicDAnnonce {
  auteur: string;
  retireeLe: Date | null;
  classes: string[];
  cohortes: string[];
  personnes: string[];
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
    lecteur.tout ||
    auteur ||
    annonce.classes.some((c) => lecteur.classes.has(c)) ||
    annonce.cohortes.some((k) => lecteur.cohortes.has(k)) ||
    (!!lecteur.personneId && annonce.personnes.includes(lecteur.personneId));
  return { lire, ecrire: lire, moderer: lire && auteur };
}

/** Le lecteur d'une adresse : ses classes, ses activités. `tout` : la portée `consulter_tout`. */
export async function lecteurDe(base: Base, adresse: string, tout: boolean): Promise<Lecteur> {
  const personneId = await personneParAdresse(base, adresse);
  const [lignes, cohortes] = await Promise.all([
    personneId
      ? base.select({ classeId: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, personneId))
      : Promise.resolve([]),
    cohortesDeLActeur(base, adresse, personneId)
  ]);
  return {
    adresse,
    tout,
    personneId,
    classes: new Set(lignes.map((l) => l.classeId)),
    cohortes: new Set([...cohortes.membre, ...cohortes.animees.keys()])
  };
}

/**
 * **La condition de lecture, en SQL** — la même que `droitsSurLAnnonce`, pour
 * ne lire en base que ce qui se montre. Le superStaff n'a pas de condition.
 */
function lisiblesPar(base: Base, lecteur: Lecteur): SQL | undefined {
  if (lecteur.tout) return undefined;
  const voies: SQL[] = [eq(lmsAnnonces.auteur, lecteur.adresse)];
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

export type Annonce = typeof lmsAnnonces.$inferSelect & { classes: string[]; cohortes: string[]; personnes: string[] };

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
 * **Le Flux** d'un lecteur, pour une année : la plus récente en tête, par
 * pages. Par rang, non par instant : la base garde la microseconde, le
 * navigateur la milliseconde, et un curseur d'instant perdrait des lignes.
 */
export async function lireLeFlux(base: Base, lecteur: Lecteur, annee: string, depuis: number, limite: number): Promise<Annonce[]> {
  const lignes = await base
    .select()
    .from(lmsAnnonces)
    .where(and(eq(lmsAnnonces.annee, annee), isNull(lmsAnnonces.retireeLe), lisiblesPar(base, lecteur)))
    .orderBy(desc(lmsAnnonces.emiseLe), desc(lmsAnnonces.id))
    .offset(depuis)
    .limit(limite);
  const publics = await publicsDe(
    base,
    lignes.map((l) => l.id)
  );
  return lignes.map((l) => ({ ...l, ...(publics.get(l.id) ?? { classes: [], cohortes: [], personnes: [] }) }));
}

/** Une annonce et son public ; `null` si elle n'existe pas. */
export async function lireLAnnonce(base: Base, id: string): Promise<Annonce | null> {
  const [ligne] = await base.select().from(lmsAnnonces).where(eq(lmsAnnonces.id, id)).limit(1);
  if (!ligne) return null;
  const publics = await publicsDe(base, [id]);
  return { ...ligne, ...(publics.get(id) ?? { classes: [], cohortes: [], personnes: [] }) };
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
  titre: string;
  texte: string;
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
      titre: e.titre,
      texte: e.texte,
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
