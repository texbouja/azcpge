/**
 * **Le colloscope, en base** (chantier 0.22, lot 3) : ce que la vérification
 * doit savoir, et l'écriture d'une feuille prête.
 */
import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  collesColleursNoms,
  collesCreneaux,
  collesLignes,
  collesRotation,
  colloscopes,
  inscriptions,
  matieres,
  personnes
} from '@/db/schema';
import { normaliserClasse } from '@/lib/sis/import-csv';
import { colleurEcrit, horaireLu, jourLu, matiereLue, type FeuilleLue } from '@/lib/import/colloscope';
import type { ColleurRapproche, ContexteColloscope, FeuilleVerifiee } from '@/lib/import/colloscope-verification';

type Base = ReturnType<typeof baseSis>;

export async function contexteColloscope(base: Base, annee: string): Promise<ContexteColloscope> {
  const [lesClasses, portes, colleurs, memoire] = await Promise.all([
    base.select({ id: classes.id, nom: classes.nom, annee: classes.annee }).from(classes).where(eq(classes.annee, annee)),
    base
      .selectDistinct({ classeId: inscriptions.classeId, groupe: inscriptions.groupeColle })
      .from(inscriptions)
      .where(and(eq(inscriptions.annee, annee), isNotNull(inscriptions.groupeColle))),
    // Les colleurs possibles : les enseignants du centre, extérieurs compris.
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(eq(personnes.statut, 'enseignant'))
      .orderBy(asc(personnes.nom)),
    base.select({ nomEcrit: collesColleursNoms.nomEcrit, personneId: collesColleursNoms.personneId }).from(collesColleursNoms)
  ]);

  const groupes = new Map<string, Set<string>>();
  for (const p of portes) (groupes.get(p.classeId) ?? groupes.set(p.classeId, new Set()).get(p.classeId)!).add(p.groupe as string);

  return {
    classes: new Map(lesClasses.map((c) => [normaliserClasse(c.nom), c])),
    groupes,
    colleurs,
    memoire: new Map(memoire.map((m) => [m.nomEcrit, m.personneId]))
  };
}

type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **Écrit une feuille prête**, en remplaçant le colloscope de la classe pour
 * l'année. Les rattrapages et les évaluations ne pointent pas ces lignes :
 * ils survivent.
 */
export async function ecrireColloscope(
  tx: Tx,
  lue: FeuilleLue,
  verifiee: FeuilleVerifiee,
  colleurs: ColleurRapproche[],
  par: string
): Promise<void> {
  const classe = verifiee.classe!;
  const colleurDe = new Map(colleurs.map((c) => [c.ecrit, c.personne?.id ?? null]));

  await tx.delete(colloscopes).where(and(eq(colloscopes.classeId, classe.id), eq(colloscopes.annee, classe.annee)));

  const colloscopeId = crypto.randomUUID();
  await tx.insert(colloscopes).values({
    id: colloscopeId,
    classeId: classe.id,
    annee: classe.annee,
    colonnes: lue.colonnes,
    importeLe: new Date(),
    modifieLe: new Date(),
    importePar: par
  });

  for (const ligne of lue.lignes) {
    const ligneId = crypto.randomUUID();
    await tx.insert(collesLignes).values({ id: ligneId, colloscopeId, rang: ligne.rang });
    await tx.insert(collesRotation).values(ligne.rotation.map((groupe, i) => ({ ligneId, colonne: i + 1, groupe })));
    if (ligne.creneaux.length) {
      await tx.insert(collesCreneaux).values(
        ligne.creneaux.map((c) => ({
          id: crypto.randomUUID(),
          ligneId,
          position: c.position,
          matiereId: matiereLue(c.matiere) as string,
          colleurId: c.colleur ? colleurDe.get(colleurEcrit(c.colleur)) ?? null : null,
          jour: jourLu(c.jour),
          debut: horaireLu(c.horaire),
          salle: c.salle
        }))
      );
    }
  }
}

/** **Enregistrer vaut confirmation** : les correspondances employées sont retenues. */
export async function retenirLesColleurs(tx: Tx, colleurs: ColleurRapproche[], par: string): Promise<void> {
  for (const c of colleurs) {
    if (!c.personne) continue;
    await tx
      .insert(collesColleursNoms)
      .values({ nomEcrit: c.ecrit, personneId: c.personne.id, retenuLe: new Date(), retenuPar: par })
      .onConflictDoUpdate({ target: collesColleursNoms.nomEcrit, set: { personneId: c.personne.id, retenuLe: new Date(), retenuPar: par } });
  }
}

export interface ColloscopeLu {
  classeId: string;
  classe: string;
  colonnes: number;
  importeLe: Date;
  lignes: Array<{
    rang: number;
    rotation: string[];
    creneaux: Array<{
      position: number;
      matiere: string;
      colleur: string | null;
      jour: number | null;
      debut: string | null;
      salle: string | null;
    }>;
  }>;
}

/** Les colloscopes de l'année, pour l'écran. */
export async function colloscopesDeLAnnee(base: Base, annee: string): Promise<ColloscopeLu[]> {
  const tetes = await base
    .select({ id: colloscopes.id, classeId: colloscopes.classeId, classe: classes.nom, colonnes: colloscopes.colonnes, importeLe: colloscopes.importeLe })
    .from(colloscopes)
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(eq(colloscopes.annee, annee))
    .orderBy(asc(classes.nom));
  if (!tetes.length) return [];

  const lignes = await base
    .select({ id: collesLignes.id, colloscopeId: collesLignes.colloscopeId, rang: collesLignes.rang })
    .from(collesLignes)
    .where(inArray(collesLignes.colloscopeId, tetes.map((t) => t.id)))
    .orderBy(asc(collesLignes.rang));
  const ids = lignes.map((l) => l.id);
  const [rotations, creneaux] = ids.length
    ? await Promise.all([
        base.select().from(collesRotation).where(inArray(collesRotation.ligneId, ids)).orderBy(asc(collesRotation.colonne)),
        base
          .select({
            ligneId: collesCreneaux.ligneId,
            position: collesCreneaux.position,
            matiere: matieres.nomCourt,
            nom: personnes.nom,
            prenom: personnes.prenom,
            jour: collesCreneaux.jour,
            debut: collesCreneaux.debut,
            salle: collesCreneaux.salle
          })
          .from(collesCreneaux)
          .innerJoin(matieres, eq(matieres.id, collesCreneaux.matiereId))
          .leftJoin(personnes, eq(personnes.id, collesCreneaux.colleurId))
          .where(inArray(collesCreneaux.ligneId, ids))
          .orderBy(asc(collesCreneaux.position))
      ])
    : [[], []];

  return tetes.map((t) => ({
    classeId: t.classeId,
    classe: t.classe,
    colonnes: t.colonnes,
    importeLe: t.importeLe,
    lignes: lignes
      .filter((l) => l.colloscopeId === t.id)
      .map((l) => ({
        rang: l.rang,
        rotation: rotations.filter((r) => r.ligneId === l.id).map((r) => r.groupe),
        creneaux: creneaux
          .filter((c) => c.ligneId === l.id)
          .map((c) => ({
            position: c.position,
            matiere: c.matiere,
            // Le nom seul : la civilité ne se garde nulle part.
            colleur: c.nom ? `${c.nom} ${c.prenom}` : null,
            jour: c.jour,
            debut: c.debut,
            salle: c.salle
          }))
      }))
  }));
}
