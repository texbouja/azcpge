import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, cohortes, cohortesMembres, cohortesSeries, collesRattrapages, matieres, periodes, periodesClasses, personnes } from '@/db/schema';
import { NATURE_DU_RATTRAPAGE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Le groupe des élèves nommés d'un rattrapage** (0.22.16, lot 2 ; Sadik,
 * 9 nov. : « je ne vois mes rattrapages ni dans Mes colles ni dans Emploi du
 * temps ») — une séance de colle n'a qu'un groupe : les élèves qu'un
 * rattrapage nomme y sont réunis, dans une série « Rattrapages » de l'année,
 * **hors des classes** : ses groupes ne se mêlent jamais aux groupes G.
 * Republier le rattrapage remet ses membres à jour.
 */
export async function groupeDesNommes(tx: Tx, periodeId: string, annee: string, eleves: string[], par: string): Promise<string> {
  const libelle = `Rattrapages ${annee}`;
  let [serie] = await tx
    .select({ id: cohortesSeries.id })
    .from(cohortesSeries)
    .where(and(eq(cohortesSeries.annee, annee), eq(cohortesSeries.nature, NATURE_DU_RATTRAPAGE), eq(cohortesSeries.libelle, libelle)));
  if (!serie) {
    serie = { id: crypto.randomUUID() };
    await tx.insert(cohortesSeries).values({ id: serie.id, annee, nature: NATURE_DU_RATTRAPAGE, libelle, creePar: par, creeLe: new Date() });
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
  return groupe.id;
}

/** Le nom du groupe, celui que *Mes colles* montre : « Rattrapage 10/11 12:00 · Maths · MP* · BOUJAIDA ». */
async function nomDuRattrapage(tx: Tx, periodeId: string): Promise<string> {
  const [r] = await tx
    .select({ jour: periodes.debutLe, heure: periodes.heureDebut, matiere: matieres.nomCourt, classe: classes.nom, colleur: personnes.nom })
    .from(periodes)
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    .leftJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .leftJoin(classes, eq(classes.id, periodesClasses.classeId))
    .leftJoin(collesRattrapages, eq(collesRattrapages.periodeId, periodes.id))
    .leftJoin(personnes, eq(personnes.id, collesRattrapages.colleurId))
    .where(eq(periodes.id, periodeId))
    .limit(1);
  if (!r) return `Rattrapage ${periodeId}`;
  const jour = `${String(r.jour).slice(8, 10)}/${String(r.jour).slice(5, 7)}`;
  return ['Rattrapage ' + jour + ' ' + r.heure, r.matiere, r.classe, r.colleur].filter(Boolean).join(' · ');
}
