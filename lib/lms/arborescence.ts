import { and, eq, isNotNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, classes, lmsDossiers, lmsPublications, matieres, personnes, collesCreneaux, collesLignes, colloscopes } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { GROUPE_DIRECTION, GROUPE_PROFS, groupeDePromotion, groupeMatiereNiveau } from '@/lib/lms/groupes';
import { cleDeLaMatiere } from '@/lib/sis/matieres-en-base';
import { COMPTE_LMS, LECTURE, TOUT, compteLms, creer, modifier } from '@/lib/lms/fichiers';
import { appliquerLePartage, cleDeLEspace, cleDuProfesseur, dossierRacine, principaux } from '@/lib/lms/publications';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **L'arborescence du compte `lms`** (plan 0.20, § 8 ; plan 0.21, § 3) :
 *
 *     professeurs/<professeur>/     partagé à ce professeur seul, tous droits
 *     communs/<matière>-<niveau>/   partagé au groupe matière-niveau
 *     communs/profs/                partagé à tous les professeurs
 *     entrees/<groupe>/             la porte d'entrée d'une promotion, de la direction
 *
 * Un professeur ne voit que son dossier, pas son parent : il n'a aucun droit
 * à la racine, et c'est ce qui garde les dossiers de ses collègues fermés. Il
 * ne peut donc pas créer le sien — Stalwart exige pour cela un droit de
 * partage sur le parent. C'est l'administration applicative qui le pose, au
 * seul nom de son titulaire, et n'y voit plus rien ensuite. Chaque
 * identifiant s'écrit en base.
 *
 * **Idempotente** : relancée, elle crée ce qui manque. Un dossier qui existe
 * n'est plus touché : l'administration n'y a plus aucun droit (0.21).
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

/**
 * Le nom du dossier d'un professeur : `prenom_nom`. Un point ferait prendre
 * le chemin de Files pour un fichier (`/files/prenom.nom`), qui s'ouvrirait
 * vide.
 */
export function nomDuDossier(adresse: string): string {
  return adresse.split('@')[0].replace(/\./g, '_');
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
  const portes = await poserLesPortes(creds, base, lmsId, domaine, anneeCourante);

  const charges = await base
    .selectDistinct({ email: personnes.email, niveau: classes.niveau, matiere: cleDeLaMatiere })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, anneeCourante), isNotNull(affectations.matiereId)));

  // **Tout colleur de l'année a son dossier** (0.22, lot 6), extérieur
  // compris : ses planches y vivent, et survivent à son départ.
  const colleurs = await base
    .selectDistinct({ email: personnes.email })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .innerJoin(personnes, eq(personnes.id, collesCreneaux.colleurId))
    .where(eq(colloscopes.annee, anneeCourante));
  const profs = [...new Set([...charges, ...colleurs].map((c) => c.email.toLowerCase()))];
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
    if (await dossierRacine(base, cle)) return;
    const partage = { [principal]: TOUT };
    const [id] = await creer(creds, lmsId, [{ name: nom, parentId: parent, shareWith: partage }]);
    await retenir(base, cle, id);
    crees.push(nom);
  };

  for (const email of profs) await poser(cleDuProfesseur(email), racineProfs, nomDuDossier(email), email);
  for (const espace of espaces) await poser(cleDeLEspace(espace), racineCommuns, espace, `${espace}@${domaine}`);

  return {
    professeurs: profs.length,
    espaces: espaces.length,
    crees: [...portes.crees, ...crees],
    inconnues: [...portes.inconnues, ...inconnues]
  };
}

/**
 * **Les portes d'entrée du compte `lms`** (plan 0.21, § 3) : un dossier vide
 * par promotion de l'année, et un pour la direction, partagé en lecture au
 * groupe. Un compte n'entre dans les droits d'un membre qu'au moment où ses
 * appartenances sont réécrites (journal 0.21, mesures 13 à 17) : la porte se
 * pose donc **avant** les appartenances, et ne se retire jamais. Ensuite,
 * chaque publication se lit aussitôt, vérifiée pièce par pièce.
 *
 * Une porte posée n'est plus touchée : son partage ne change jamais. Qui la
 * pose y figure pourtant, pour qu'elle reste à portée de l'administration —
 * un nœud qui porte son propre partage n'hérite plus de celui de son parent.
 */
export async function poserLesPortes(
  creds: StalwartCredentials,
  base: Base,
  lmsId: string,
  domaine: string,
  anneeCourante: string
): Promise<{ crees: string[]; inconnues: string[] }> {
  const racineEntrees = await racine(base, creds, lmsId, 'entrees');
  const lesClasses = await base
    .select({ annee: classes.annee, adresseGroupe: classes.adresseGroupe })
    .from(classes)
    .where(and(eq(classes.annee, anneeCourante), isNotNull(classes.adresseGroupe)));
  const groupes = [...new Set(lesClasses.map((c) => groupeDePromotion(c.adresseGroupe as string, c.annee))), GROUPE_DIRECTION];

  const moi = creds.username.toLowerCase();
  const ids = await principaux(creds, [moi, ...groupes.map((g) => `${g}@${domaine}`)]);
  const titulaire = ids.get(moi);
  if (!titulaire) return { crees: [], inconnues: [moi] };

  const crees: string[] = [];
  const inconnues: string[] = [];
  for (const groupe of groupes) {
    const principal = ids.get(`${groupe}@${domaine}`);
    if (!principal) {
      inconnues.push(`${groupe}@${domaine}`);
      continue;
    }
    const cle = `porte:${groupe}`;
    if (await dossierRacine(base, cle)) continue;
    const partage = { [titulaire]: TOUT, [principal]: LECTURE };
    const [id] = await creer(creds, lmsId, [{ name: groupe, parentId: racineEntrees, shareWith: partage }]);
    await retenir(base, cle, id);
    crees.push(`entrees/${groupe}`);
  }
  return { crees, inconnues };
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

/**
 * **Les dossiers de ces professeurs seulement** (0.16) — ce que *Poser les
 * dossiers* fait pour tous, borné à quelques adresses : la démonstration pose
 * ceux de ses comptes sans toucher à ceux du centre. Rend les dossiers créés.
 */
export async function poserLesDossiersDe(creds: StalwartCredentials, base: Base, lmsId: string, adresses: string[]): Promise<string[]> {
  const racineProfs = await racine(base, creds, lmsId, 'professeurs');
  const ids = await principaux(creds, adresses);
  const crees: string[] = [];
  for (const adresse of adresses.map((a) => a.toLowerCase())) {
    const principal = ids.get(adresse);
    if (!principal || (await dossierRacine(base, cleDuProfesseur(adresse)))) continue;
    const [id] = await creer(creds, lmsId, [{ name: nomDuDossier(adresse), parentId: racineProfs, shareWith: { [principal]: TOUT } }]);
    await retenir(base, cleDuProfesseur(adresse), id);
    crees.push(adresse);
  }
  return crees;
}
