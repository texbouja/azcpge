import { and, eq, isNotNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, classes, lmsDossiers, lmsPublications, matieres, personnes } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { GROUPE_PROFS, groupeMatiereNiveau } from '@/lib/lms/groupes';
import { COMPTE_LMS, TOUT, compteLms, creer, modifier } from '@/lib/lms/fichiers';
import { appliquerLePartage, cleDeLEspace, cleDuProfesseur, dossierRacine, principaux } from '@/lib/lms/publications';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **L'arborescence du compte `lms`** (plan 0.20, § 8) :
 *
 *     professeurs/<professeur>/     partagé à ce professeur seul, tous droits
 *     communs/<matière>-<niveau>/   partagé au groupe matière-niveau
 *     communs/profs/                partagé à tous les professeurs
 *
 * Un professeur ne voit que son dossier, pas son parent : il n'a aucun droit
 * à la racine, et c'est ce qui garde les dossiers de ses collègues fermés. Il
 * ne peut donc pas créer le sien — c'est l'administration qui le pose, ou
 * l'exploitation à la rentrée. Chaque identifiant s'écrit en base.
 *
 * **Idempotente** : relancée, elle crée ce qui manque et repose les partages
 * de ce qui existe.
 */
export async function trouverLeCompteLms(creds: StalwartCredentials, domaine: string): Promise<string | null> {
  const vu = await compteLms(creds, domaine);
  if (vu) return vu;
  // L'exploitation n'en est pas membre : elle le trouve par l'annuaire.
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!accountId) return null;
  const r = (await serverStalwartJmap(creds, [['x:Account/query', { accountId, filter: { name: COMPTE_LMS } }, 'q']])) as unknown as Array<
    [string, { ids?: string[] }, string]
  >;
  return r[0]?.[1]?.ids?.[0] ?? null;
}

async function retenir(base: Base, cle: string, noeud: string) {
  await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
}

async function racine(base: Base, creds: StalwartCredentials, lmsId: string, nom: string): Promise<string> {
  const cle = `racine:${nom}`;
  const connu = await dossierRacine(base, cle);
  if (connu) return connu;
  const [id] = await creer(creds, lmsId, [{ name: nom, parentId: null }]);
  await retenir(base, cle, id);
  return id;
}

export interface Arborescence {
  professeurs: number;
  espaces: number;
  crees: string[];
  /** Les adresses que l'annuaire n'a pas su nommer — leur dossier attend. */
  inconnues: string[];
}

export async function poserLArborescence(
  creds: StalwartCredentials,
  base: Base,
  lmsId: string,
  domaine: string,
  anneeCourante: string
): Promise<Arborescence> {
  await retenir(base, 'compte', lmsId);
  const racineProfs = await racine(base, creds, lmsId, 'professeurs');
  const racineCommuns = await racine(base, creds, lmsId, 'communs');

  const charges = await base
    .selectDistinct({ email: personnes.email, niveau: classes.niveau, matiere: matieres.nomCourt })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, anneeCourante), isNotNull(affectations.matiereId)));

  const profs = [...new Set(charges.map((c) => c.email.toLowerCase()))];
  const espaces = [...new Set(charges.map((c) => groupeMatiereNiveau(c.matiere, c.niveau)))];
  if (profs.length) espaces.push(GROUPE_PROFS);

  const ids = await principaux(creds, [...profs, ...espaces.map((e) => `${e}@${domaine}`)]);
  const crees: string[] = [];
  const inconnues: string[] = [];

  const poser = async (cle: string, parent: string, nom: string, adresse: string) => {
    const principal = ids.get(adresse);
    if (!principal) {
      inconnues.push(adresse);
      return;
    }
    const partage = { [principal]: TOUT };
    const connu = await dossierRacine(base, cle);
    if (connu) {
      await modifier(creds, lmsId, { [connu]: { shareWith: partage } });
      return;
    }
    const [id] = await creer(creds, lmsId, [{ name: nom, parentId: parent, shareWith: partage }]);
    await retenir(base, cle, id);
    crees.push(nom);
  };

  for (const email of profs) await poser(cleDuProfesseur(email), racineProfs, email.split('@')[0], email);
  for (const espace of espaces) await poser(cleDeLEspace(espace), racineCommuns, espace, `${espace}@${domaine}`);

  return { professeurs: profs.length, espaces: espaces.length, crees, inconnues };
}

/**
 * **Confier les documents d'un professeur qui part** : son dossier passe au
 * successeur, et ses publications avec — elles restent en ligne, sous le nom
 * de celui qui les tient désormais. La trace garde le premier auteur.
 */
export async function confier(
  creds: StalwartCredentials,
  base: Base,
  lmsId: string,
  de: string,
  a: string
): Promise<boolean> {
  const dossier = await dossierRacine(base, cleDuProfesseur(de));
  if (!dossier) return false;
  const ids = await principaux(creds, [a]);
  const principal = ids.get(a.toLowerCase());
  if (!principal) return false;
  await modifier(creds, lmsId, { [dossier]: { shareWith: { [principal]: TOUT } } });
  const siennes = await base
    .update(lmsPublications)
    .set({ auteur: a.toLowerCase() })
    .where(eq(lmsPublications.auteur, de.toLowerCase()))
    .returning({ id: lmsPublications.id, publieeLe: lmsPublications.publieeLe, retireeLe: lmsPublications.retireeLe });
  // Chaque publication porte son propre partage, où figurait l'ancien titulaire :
  // il se repose au nom du nouveau, sans quoi celui-ci n'y aurait pas la main.
  const ctx = { base, creds, lmsId, domaine: a.split('@')[1] ?? '', origine: '' };
  for (const p of siennes) await appliquerLePartage(ctx, p.id, !!p.publieeLe && !p.retireeLe);
  return true;
}
