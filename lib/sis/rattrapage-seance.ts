import { and, eq, inArray, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, inscriptions, cohortes, cohortesAnimateurs, cohortesClasses, cohortesMembres, cohortesSeries, collesCreneaux, collesLignes, collesRattrapages, colloscopes, periodes, periodesClasses, personnes } from '@/db/schema';
import { NATURE_DU_GROUPE_DE_RATTRAPAGE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Le groupe des élèves nommés d'un rattrapage** (0.22.16, lot 2 ; Sadik,
 * 9 nov. : « je ne vois mes rattrapages ni dans Mes colles ni dans Emploi du
 * temps ») — une séance de colle n'a qu'un groupe : les élèves qu'un
 * rattrapage nomme y sont réunis, dans une série à lui — une série est une
 * partition, et un élève a plusieurs rattrapages —, **hors des classes** :
 * ses groupes ne se mêlent jamais aux groupes G.
 * Republier le rattrapage remet ses membres à jour.
 */
export async function groupeDesNommes(
  tx: Tx,
  r: { periodeId: string; annee: string; classeIds: string[]; colleurId: string },
  eleves: string[],
  par: string
): Promise<string> {
  const { periodeId, annee } = r;
  // Une série par rattrapage : une série est une partition, et un élève a plusieurs rattrapages.
  const libelle = `Rattrapage ${periodeId}`;
  let [serie] = await tx
    .select({ id: cohortesSeries.id })
    .from(cohortesSeries)
    .where(and(eq(cohortesSeries.annee, annee), eq(cohortesSeries.nature, NATURE_DU_GROUPE_DE_RATTRAPAGE), eq(cohortesSeries.libelle, libelle)));
  if (!serie) {
    serie = { id: crypto.randomUUID() };
    await tx.insert(cohortesSeries).values({ id: serie.id, annee, nature: NATURE_DU_GROUPE_DE_RATTRAPAGE, libelle, creePar: par, creeLe: new Date() });
  }
  const nom = await nomDuRattrapage(tx, periodeId);
  // Retrouvé par son nom d'avant, s'il a changé (le rattrapage déplacé) : un membre le désigne déjà.
  let [groupe] = await tx
    .select({ id: cohortes.id })
    .from(cohortes)
    .innerJoin(cohortesMembres, eq(cohortesMembres.cohorteId, cohortes.id))
    .where(and(eq(cohortes.serieId, serie.id), eq(cohortes.nom, nom)))
    .limit(1);
  if (!groupe) [groupe] = await tx.select({ id: cohortes.id }).from(cohortes).where(and(eq(cohortes.serieId, serie.id), eq(cohortes.nom, `Rattrapage ${periodeId}`)));
  if (!groupe) {
    groupe = { id: crypto.randomUUID() };
    await tx.insert(cohortes).values({
      id: groupe.id,
      annee,
      serieId: serie.id,
      nom,
      debutLe: `${annee.slice(0, 4)}-09-01`,
      finLe: `${annee.slice(5, 9)}-08-31`,
      origine: 'officielle',
      membresPar: 'liste',
      droitMembres: 'commenter',
      droitAnimateurs: 'editer',
      creePar: par,
      creeLe: new Date()
    });
  }
  await tx.update(cohortes).set({ nom }).where(eq(cohortes.id, groupe.id));
  await tx.delete(cohortesMembres).where(eq(cohortesMembres.cohorteId, groupe.id));
  if (eleves.length) await tx.insert(cohortesMembres).values([...new Set(eleves)].map((personneId) => ({ cohorteId: groupe.id, serieId: serie.id, personneId })));
  // Comme un groupe G : sa classe, et son colleur pour animateur — l'appel et la clôture passent par eux.
  await tx.delete(cohortesClasses).where(eq(cohortesClasses.cohorteId, groupe.id));
  await tx.insert(cohortesClasses).values([...new Set(r.classeIds)].map((classeId) => ({ cohorteId: groupe.id, classeId })));
  await tx.delete(cohortesAnimateurs).where(eq(cohortesAnimateurs.cohorteId, groupe.id));
  await tx.insert(cohortesAnimateurs).values({ cohorteId: groupe.id, personneId: r.colleurId });
  return groupe.id;
}

/** Le nom du groupe, celui que *Mes colles* montre : « Rattr. 10/11 12:00 · MP* · BOUJAIDA ». */
async function nomDuRattrapage(tx: Tx, periodeId: string): Promise<string> {
  const [r] = await tx
    .select({ jour: periodes.debutLe, heure: periodes.heureDebut, classe: classes.nom, colleur: personnes.nom })
    .from(periodes)
    .leftJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .leftJoin(classes, eq(classes.id, periodesClasses.classeId))
    .leftJoin(collesRattrapages, eq(collesRattrapages.periodeId, periodes.id))
    .leftJoin(personnes, eq(personnes.id, collesRattrapages.colleurId))
    .where(eq(periodes.id, periodeId))
    .limit(1);
  if (!r) return `Rattrapage ${periodeId}`;
  const jour = `${String(r.jour).slice(8, 10)}/${String(r.jour).slice(5, 7)}`;
  // Toutes ses classes (0.22.16, lot 4).
  const lesClasses = (
    await tx.select({ nom: classes.nom }).from(periodesClasses).innerJoin(classes, eq(classes.id, periodesClasses.classeId)).where(eq(periodesClasses.periodeId, periodeId))
  )
    .map((c) => c.nom)
    .sort()
    .join(', ');
  // Quarante caractères au plus (le nom d'une cohorte) : la date, l'heure, les classes, le colleur la rendent unique.
  return ['Rattr. ' + jour + ' ' + r.heure, lesClasses || r.classe, r.colleur].filter(Boolean).join(' · ').slice(0, 40);
}

/** La nature du colloscope qui porte les créneaux des rattrapages d'une classe : jamais intégré, jamais montré. */
export const NATURE_DU_COLLOSCOPE_DES_RATTRAPAGES = 'rattrapage';

/**
 * **Le créneau d'un rattrapage** (0.22.16) — *Mes colles* ouvre planche,
 * dépôt, évaluation et clôture par un créneau de colloscope. Un rattrapage a
 * le sien, **de même identifiant que lui**, dans un colloscope « rattrapage »
 * de sa classe : une ligne par rattrapage, que rien n'intègre à l'emploi du
 * temps (le colloscope des colles et celui des simulations seuls le sont).
 * Rend son identifiant.
 */
export async function creneauDuRattrapage(
  tx: Tx,
  r: { id: string; annee: string; classeId: string; matiereId: string; colleurId: string; debutLe: string; heureDebut: string; salle: string | null },
  par: string
): Promise<string> {
  let [k] = await tx
    .select({ id: colloscopes.id })
    .from(colloscopes)
    .where(and(eq(colloscopes.classeId, r.classeId), eq(colloscopes.annee, r.annee), eq(colloscopes.nature, NATURE_DU_COLLOSCOPE_DES_RATTRAPAGES)));
  if (!k) {
    k = { id: crypto.randomUUID() };
    await tx.insert(colloscopes).values({ id: k.id, classeId: r.classeId, annee: r.annee, colonnes: 1, importeLe: new Date(), importePar: par, nature: NATURE_DU_COLLOSCOPE_DES_RATTRAPAGES });
  }
  const jour = new Date(`${r.debutLe}T12:00:00Z`).getUTCDay() || 7;
  const valeurs = { matiereId: r.matiereId, colleurId: r.colleurId, jour, debut: r.heureDebut, salle: r.salle };
  const [deja] = await tx.select({ id: collesCreneaux.id }).from(collesCreneaux).where(eq(collesCreneaux.id, r.id));
  if (deja) {
    await tx.update(collesCreneaux).set(valeurs).where(eq(collesCreneaux.id, r.id));
    return r.id;
  }
  const [{ rang }] = await tx.select({ rang: sql<number>`coalesce(max(${collesLignes.rang}), 0) + 1` }).from(collesLignes).where(eq(collesLignes.colloscopeId, k.id));
  const ligneId = crypto.randomUUID();
  await tx.insert(collesLignes).values({ id: ligneId, colloscopeId: k.id, rang });
  await tx.insert(collesCreneaux).values({ id: r.id, ligneId, position: 1, ...valeurs });
  return r.id;
}

/** Les classes de ces élèves, cette année-là (0.22.16, lot 4). */
export async function classesDesEleves(tx: Tx, eleves: string[], annee: string): Promise<string[]> {
  if (!eleves.length) return [];
  const lignes = await tx
    .selectDistinct({ classeId: inscriptions.classeId })
    .from(inscriptions)
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.personneId, eleves)));
  return lignes.map((l) => l.classeId).sort();
}
