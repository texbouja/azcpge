import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsDossiers, personnes, tipeSujets } from '@/db/schema';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { compteLms, creer, ECRITURE, LECTURE, lireNoeuds, modifier, tousLesNoeuds, TOUT, type Droits } from '@/lib/lms/fichiers';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { nomDuDossier } from '@/lib/lms/arborescence';
import { dossierRacine, principaux } from '@/lib/lms/publications';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import type { Deplacement } from '@/lib/sis/tipe-en-base';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le dossier TIPE de l'élève** (chantier 0.90, plan § 4) — dans le Drive
 * du centre, `eleves/<prenom_nom>/TIPE/<année>/`.
 *
 * | qui | droit |
 * | --- | --- |
 * | l'élève | écrire, sans partager |
 * | son encadrant | lire |
 * | la direction (`direction@`) | lire |
 * | `sisadmin@` | tout : il pose le dossier et en tient le partage |
 *
 * **Le partage se recopie sur chaque pièce à sa création** (mesure du
 * lot 1) : changer celui du dossier ne touche pas ce qu'il contient. Le
 * reporter, c'est donc réécrire le dossier **et tout son sous-arbre**, d'un
 * seul appel ; l'ancien encadrant perd la lecture aussitôt, le nouveau la
 * reçoit aussitôt.
 */
export const RACINE_DES_ELEVES = 'eleves';
export const DOSSIER_TIPE = 'TIPE';

const SUJET = 'tache:tipe-dossiers';
const cleDuDossier = (adresse: string, annee: string) => `tipe:${adresse.toLowerCase()}:${annee}`;

async function retenir(base: Base, cle: string, noeud: string) {
  await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
}

export interface Contexte {
  creds: StalwartCredentials;
  lmsId: string;
  domaine: string;
}

/** Le compte des tâches dans le Drive du centre ; `null` hors de l'identité du socle. */
async function contexte(domaine: string): Promise<Contexte | null> {
  const creds = await droitsDesTaches(SUJET);
  if (!creds) return null;
  const lmsId = await compteLms(creds, domaine);
  if (!lmsId) return null;
  return { creds, lmsId, domaine };
}

/** Le partage voulu du dossier d'un élève : lui, son encadrant, la direction, le centre. */
export async function partageVoulu(ctx: Contexte, eleve: string, encadrant: string | null): Promise<Record<string, Droits>> {
  const direction = `${GROUPE_DIRECTION}@${ctx.domaine}`;
  const ids = await principaux(ctx.creds, [ctx.creds.username, eleve, direction, ...(encadrant ? [encadrant] : [])]);
  const partage: Record<string, Droits> = {};
  const moi = ids.get(ctx.creds.username.toLowerCase());
  if (moi) partage[moi] = TOUT;
  const lui = ids.get(eleve.toLowerCase());
  if (lui) partage[lui] = ECRITURE;
  const dir = ids.get(direction);
  if (dir) partage[dir] = LECTURE;
  const enc = encadrant ? ids.get(encadrant.toLowerCase()) : null;
  if (enc) partage[enc] = LECTURE;
  return partage;
}

/** L'élève et son encadrant, par leurs adresses. */
export async function adressesDuSujet(base: Base, eleveId: string, annee: string): Promise<{ eleve: string; encadrant: string | null } | null> {
  const [e] = await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.id, eleveId)).limit(1);
  if (!e) return null;
  const [s] = await base
    .select({ email: personnes.email })
    .from(tipeSujets)
    .innerJoin(personnes, eq(personnes.id, tipeSujets.encadrantId))
    .where(and(eq(tipeSujets.annee, annee), eq(tipeSujets.eleveId, eleveId)))
    .limit(1);
  return { eleve: e.email.toLowerCase(), encadrant: s?.email.toLowerCase() ?? null };
}

/** Un dossier enfant sans partage propre, créé au besoin. */
async function enfant(ctx: Contexte, parent: string | null, nom: string): Promise<string> {
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const present = noeuds.find((n) => n.parentId === parent && n.name === nom && !n.blobId);
  if (present) return present.id;
  const [id] = await creer(ctx.creds, ctx.lmsId, [{ name: nom, parentId: parent }]);
  return id;
}

/**
 * **Le dossier de l'élève, posé s'il manque** — y compris quand l'élève l'a
 * détruit : il se repose vide, avec ses partages. Rend son nœud.
 */
export async function dossierDeLEleve(base: Base, eleveId: string, annee: string): Promise<string | null> {
  const qui = await adressesDuSujet(base, eleveId, annee);
  if (!qui) return null;
  const ctx = await contexte(qui.eleve.split('@')[1] ?? '');
  if (!ctx) return null;
  const cle = cleDuDossier(qui.eleve, annee);
  const connu = await dossierRacine(base, cle);
  if (connu && (await lireNoeuds(ctx.creds, ctx.lmsId, [connu])).length) return connu;

  const racine = (await dossierRacine(base, `racine:${RACINE_DES_ELEVES}`)) ?? (await enfant(ctx, null, RACINE_DES_ELEVES));
  await retenir(base, `racine:${RACINE_DES_ELEVES}`, racine);
  const sien = await enfant(ctx, racine, nomDuDossier(qui.eleve));
  const tipe = await enfant(ctx, sien, DOSSIER_TIPE);
  const [id] = await creer(ctx.creds, ctx.lmsId, [{ name: annee, parentId: tipe, shareWith: await partageVoulu(ctx, qui.eleve, qui.encadrant) }]);
  await retenir(base, cle, id);
  return id;
}

/** **Reporter le partage** du dossier d'un élève sur son encadrant du moment — le dossier et tout ce qu'il contient. */
export async function repartager(base: Base, eleveId: string, annee: string): Promise<boolean> {
  const qui = await adressesDuSujet(base, eleveId, annee);
  if (!qui) return false;
  const dossier = await dossierRacine(base, cleDuDossier(qui.eleve, annee));
  if (!dossier) return false;
  const ctx = await contexte(qui.eleve.split('@')[1] ?? '');
  if (!ctx) return false;
  const tous = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  if (!tous.some((n) => n.id === dossier)) return false;
  const sousArbre = [dossier];
  for (let i = 0; i < sousArbre.length; i++) for (const n of tous) if (n.parentId === sousArbre[i]) sousArbre.push(n.id);
  const partage = await partageVoulu(ctx, qui.eleve, qui.encadrant);
  await modifier(ctx.creds, ctx.lmsId, Object.fromEntries(sousArbre.map((id) => [id, { shareWith: partage }])));
  return true;
}

/**
 * **Le dossier suit l'encadrant** — après un geste d'*Encadrement*. Un échec
 * ne défait pas le geste : la tâche de nuit le rattrape (plan § 4).
 */
export async function suivreLesDeplacements(base: Base, annee: string, deplacements: Deplacement[]): Promise<number> {
  let faits = 0;
  for (const d of deplacements) {
    try {
      if (await repartager(base, d.eleveId, annee)) faits++;
    } catch (error) {
      oublierLesDroits(SUJET);
      logger.warn('TIPE : le dossier d’un élève n’a pas suivi son encadrant', { eleveId: d.eleveId, error: error instanceof Error ? error.message : 'inconnu' });
    }
  }
  return faits;
}

/**
 * **La tâche de nuit** : chaque dossier TIPE de l'année reprend le partage
 * que l'encadrement dit — un encadrant parti, un geste dont le report a
 * échoué. Un dossier détruit par l'élève ne se repose qu'à son prochain dépôt.
 */
export async function rattraperLesDossiers(base: Base, annee: string): Promise<{ dossiers: number; reportes: number }> {
  const cles = await base.select({ cle: lmsDossiers.cle }).from(lmsDossiers);
  const siens = cles.filter((c) => c.cle.startsWith('tipe:') && c.cle.endsWith(`:${annee}`)).map((c) => c.cle.slice(5, -(annee.length + 1)));
  if (!siens.length) return { dossiers: 0, reportes: 0 };
  const eleves = await base.select({ id: personnes.id }).from(personnes).where(inArray(personnes.email, siens));
  const reportes = await suivreLesDeplacements(
    base,
    annee,
    eleves.map((e) => ({ eleveId: e.id, avant: null, apres: null }))
  );
  return { dossiers: siens.length, reportes };
}
