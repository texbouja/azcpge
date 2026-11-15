/**
 * **Le rattrapage de colle, en base** (chantier 0.22, lot 4) — la face qui vit
 * à côté de la période : colleur, salle, publication, groupes.
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { cohortes, collesRattrapages, inscriptions, periodes, periodesClasses, periodesCohortes, periodesEleves, personnes } from '@/db/schema';
import type { FaceColle } from '@/lib/sis/rattrapage';
import { NATURE_DU_RATTRAPAGE } from '@/lib/sis/natures';
import { cohortesParNom, groupesPortes, membresDesGroupes } from '@/lib/sis/groupes-de-colle';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Écrit la face**, ou la retire si la période n'est plus une colle. La
 * publication se garde : corriger une salle ne dépublie pas.
 */
export async function accorderLaFaceColle(tx: Tx, periodeId: string, nature: string, face: FaceColle | null) {
  if (nature !== NATURE_DU_RATTRAPAGE) {
    await tx.delete(collesRattrapages).where(eq(collesRattrapages.periodeId, periodeId));
    await tx.delete(periodesCohortes).where(eq(periodesCohortes.periodeId, periodeId));
    await tx.delete(periodesEleves).where(eq(periodesEleves.periodeId, periodeId));
    return;
  }
  if (!face) return;

  await tx
    .insert(collesRattrapages)
    .values({ periodeId, colleurId: face.colleurId, salle: face.salle })
    .onConflictDoUpdate({ target: collesRattrapages.periodeId, set: { colleurId: face.colleurId, salle: face.salle } });

  // Les élèves nommés (0.22.16) : remplacés quand la face les dit, gardés sinon.
  if (face.eleves) {
    await tx.delete(periodesEleves).where(eq(periodesEleves.periodeId, periodeId));
    if (face.eleves.length) await tx.insert(periodesEleves).values(face.eleves.map((personneId) => ({ periodeId, personneId })));
  }

  await tx.delete(periodesCohortes).where(eq(periodesCohortes.periodeId, periodeId));
  if (face.groupes.length) {
    // Les groupes visés sont des cohortes, dans la classe du rattrapage (0.14).
    const [p] = await tx
      .select({ classeId: periodesClasses.classeId, annee: periodes.annee })
      .from(periodesClasses)
      .innerJoin(periodes, eq(periodes.id, periodesClasses.periodeId))
      .where(eq(periodesClasses.periodeId, periodeId))
      .limit(1);
    const parNom = p ? await cohortesParNom(tx, p.classeId, p.annee) : new Map<string, string>();
    const ids = face.groupes.map((g) => parNom.get(g)).filter((id): id is string => !!id);
    if (ids.length) await tx.insert(periodesCohortes).values(ids.map((cohorteId) => ({ periodeId, cohorteId })));
  }
}

export interface FaceLue extends FaceColle {
  periodeId: string;
  /** Les élèves nommés, « Prénom NOM », dans l'ordre des noms (0.22.16). */
  nommes: string[];
  colleur: string | null;
  publieLe: Date | null;
}

/** Les faces des rattrapages, pour l'Agenda. */
export async function facesDesRattrapages(base: Base, periodeIds: string[]): Promise<FaceLue[]> {
  if (periodeIds.length === 0) return [];

  const [faces, groupes, nommes] = await Promise.all([
    base
      .select({
        periodeId: collesRattrapages.periodeId,
        colleurId: collesRattrapages.colleurId,
        nom: personnes.nom,
        prenom: personnes.prenom,
        salle: collesRattrapages.salle,
        publieLe: collesRattrapages.publieLe
      })
      .from(collesRattrapages)
      .leftJoin(personnes, eq(personnes.id, collesRattrapages.colleurId))
      .where(inArray(collesRattrapages.periodeId, periodeIds)),
    // Le nom d'un groupe se lit chez sa cohorte (0.14).
    base
      .select({ periodeId: periodesCohortes.periodeId, groupe: cohortes.nom })
      .from(periodesCohortes)
      .innerJoin(cohortes, eq(cohortes.id, periodesCohortes.cohorteId))
      .where(inArray(periodesCohortes.periodeId, periodeIds)),
    base
      .select({ periodeId: periodesEleves.periodeId, personneId: periodesEleves.personneId, nom: personnes.nom, prenom: personnes.prenom })
      .from(periodesEleves)
      .innerJoin(personnes, eq(personnes.id, periodesEleves.personneId))
      .where(inArray(periodesEleves.periodeId, periodeIds))
  ]);

  return faces.map((f) => ({
    periodeId: f.periodeId,
    colleurId: f.colleurId,
    // Le nom seul : la civilité ne se garde nulle part (Sadik, 26 sept.).
    colleur: f.nom ? `${f.nom} ${f.prenom}` : null,
    salle: f.salle,
    publieLe: f.publieLe,
    groupes: groupes
      .filter((g) => g.periodeId === f.periodeId)
      .map((g) => g.groupe)
      .sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })),
    eleves: nommes.filter((n) => n.periodeId === f.periodeId).map((n) => n.personneId),
    nommes: nommes
      .filter((n) => n.periodeId === f.periodeId)
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      .map((n) => `${n.prenom} ${n.nom}`)
  }));
}

/** Les groupes de colle que portent les élèves d'une classe, une année. */
export async function groupesDeLaClasse(base: Base | Tx, classeId: string, annee: string): Promise<string[]> {
  // Cohortes ou inscription, selon la classe (0.14, lot 2).
  return groupesPortes(base, classeId, annee);
}

/** Les adresses des élèves des groupes visés : ceux qu'on prévient. */
export async function elevesDesGroupes(base: Base, classeId: string, annee: string, groupes: string[]): Promise<string[]> {
  if (groupes.length === 0) return [];

  const ids = await membresDesGroupes(base, classeId, annee, groupes);
  if (!ids.length) return [];
  const lignes = await base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, ids));

  return lignes.map((l) => l.email);
}

/**
 * **Un groupe ou un colleur inconnus sont des refus, pas des pannes** : les
 * groupes doivent être portés par des élèves de la classe cette année-là, le
 * colleur doit être une personne du centre. Rend le champ fautif, ou `null`.
 */
export async function fauteDeLaFace(
  base: Base,
  face: FaceColle,
  classeIds: string[],
  annee: string
): Promise<'groupes' | 'eleves' | 'colleurId' | null> {
  if (face.groupes.length) {
    if (classeIds.length !== 1) return 'groupes';
    const portes = new Set(await groupesDeLaClasse(base, classeIds[0], annee));
    if (face.groupes.some((g) => !portes.has(g))) return 'groupes';
  }
  // Les élèves nommés sont des inscrits de ses classes, cette année-là (0.22.16, lots 2 et 4).
  if (face.eleves?.length) {
    if (!classeIds.length) return 'eleves';
    const inscrits = await base
      .selectDistinct({ id: inscriptions.personneId })
      .from(inscriptions)
      .where(and(inArray(inscriptions.classeId, classeIds), eq(inscriptions.annee, annee), inArray(inscriptions.personneId, face.eleves)));
    if (inscrits.length !== new Set(face.eleves).size) return 'eleves';
  }
  if (face.colleurId) {
    const [colleur] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, face.colleurId)).limit(1);
    if (!colleur) return 'colleurId';
  }
  return null;
}
