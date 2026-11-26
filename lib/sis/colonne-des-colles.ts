/**
 * **La colonne des colles** (chantier 0.04.14 ; Sadik, 26 nov. 2026).
 *
 * Pour chaque niveau, chaque matière qui a des colles au colloscope du niveau
 * et chaque trimestre commencé, un devoir « Colle » qui porte la moyenne de
 * colles du trimestre (`source = 'colles'`, 0.22 lot 9) et compte dans la
 * moyenne de la matière, coefficient 1 jusqu'à ce qu'on le règle.
 *
 * Il pend à un événement d'une nature hors de l'Agenda, daté du dernier jour
 * du trimestre — sa colonne vient après les DS du trimestre. Les identifiants
 * se déduisent de l'année, du trimestre, du niveau et de la matière : poser
 * deux fois ne pose rien de plus, même si deux lectures se croisent.
 */
import { and, eq, inArray, lte } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, collesCreneaux, collesLignes, colloscopes, devoirs, matieres, periodes, periodesClasses, trimestres } from '@/db/schema';
import { NATURE_DES_COLLES_DU_TRIMESTRE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;

/** L'identifiant de l'événement d'une colonne — déduit, jamais tiré. Pur. */
export const idDeLaColonne = (annee: string, trimestre: number, niveau: string, matiereId: string) =>
  `colles:${annee}:T${trimestre}:${niveau}:${matiereId}`;

/** Pose ce qui manque ; rend le nombre de colonnes posées. */
export async function poserLesColonnesDeColles(base: Base, annee: string, aujourdhui: string): Promise<number> {
  const commences = await base
    .select({ rang: trimestres.rang, fin: trimestres.fin })
    .from(trimestres)
    .where(and(eq(trimestres.annee, annee), lte(trimestres.debut, aujourdhui)));
  if (!commences.length) return 0;

  // Les matières qui ont des colles au colloscope de chaque niveau.
  const lignes = await base
    .selectDistinct({ niveau: classes.niveau, matiereId: collesCreneaux.matiereId, matiere: matieres.nom })
    .from(colloscopes)
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .innerJoin(collesLignes, eq(collesLignes.colloscopeId, colloscopes.id))
    .innerJoin(collesCreneaux, eq(collesCreneaux.ligneId, collesLignes.id))
    .innerJoin(matieres, eq(matieres.id, collesCreneaux.matiereId))
    .where(and(eq(colloscopes.annee, annee), eq(colloscopes.nature, 'colle')));
  if (!lignes.length) return 0;

  const voulues = commences.flatMap((t) =>
    lignes.map((l) => ({ id: idDeLaColonne(annee, t.rang, l.niveau, l.matiereId!), trimestre: t, ...l }))
  );
  const deja = new Set(
    (await base.select({ id: periodes.id }).from(periodes).where(inArray(periodes.id, voulues.map((v) => v.id)))).map((p) => p.id)
  );
  const manquantes = voulues.filter((v) => !deja.has(v.id));
  if (!manquantes.length) return 0;

  const lesClasses = await base.select({ id: classes.id, niveau: classes.niveau }).from(classes).where(eq(classes.annee, annee));
  for (const c of manquantes) {
    const jour = String(c.trimestre.fin).slice(0, 10);
    const classeIds = lesClasses.filter((k) => k.niveau === c.niveau).map((k) => k.id);
    await base.transaction(async (tx) => {
      const [posee] = await tx
        .insert(periodes)
        .values({ id: c.id, annee, libelle: `Colle — ${c.matiere}`, type: NATURE_DES_COLLES_DU_TRIMESTRE, debutLe: jour, finLe: jour, heureDebut: '00:00', heureFin: '00:00', matiereId: c.matiereId, remplace: false })
        .onConflictDoNothing()
        .returning({ id: periodes.id });
      // Posée par une autre lecture entre-temps : elle a tout posé.
      if (!posee) return;
      if (classeIds.length) await tx.insert(periodesClasses).values(classeIds.map((classeId) => ({ periodeId: c.id, classeId }))).onConflictDoNothing();
      await tx.insert(devoirs).values({ id: `devoir-${c.id}`, periodeId: c.id, source: 'colles', coefficient: '1' }).onConflictDoNothing();
    });
  }
  return manquantes.length;
}
