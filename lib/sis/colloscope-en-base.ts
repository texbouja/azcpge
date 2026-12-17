/**
 * **Le colloscope, en base** (chantier 0.22, lot 3) : ce que la vérification
 * doit savoir, et l'écriture d'une feuille prête.
 */
import { poserLesElevesDesSeances } from '@/lib/sis/eleves-de-la-seance';
import { and, asc, eq, inArray, isNotNull, sql, isNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  affectations,
  classes,
  cohortes,
  grilleColles,
  collesColleursNoms,
  collesCreneaux,
  collesLignes,
  collesIssues,
  collesReprogrammations,
  type IssueDeColle,
  collesRotation,
  colloscopes,
  colloscopesBornes,
  groupesDeSerie,
  inscriptions,
  matieres,
  periodes,
  periodesClasses,
  personnes,
  seances
} from '@/db/schema';
import { normaliserClasse } from '@/lib/sis/import-csv';
import { colleurEcrit, horaireLu, jourLu, matiereLue, type FeuilleLue } from '@/lib/import/colloscope';
import type { ColleurRapproche, ContexteColloscope, FeuilleVerifiee } from '@/lib/import/colloscope-verification';
import type { ColleAjoutee, LigneCorrigee } from '@/lib/sis/colloscope-ligne';
import { jourDecale } from '@/lib/sis/recurrence';
import { collesDatees, rapprocher, seancesVoulues, type ColleDatee, type PorteeDeColle, type Rapprochement, type Remplacante, type Reprogrammation, type SeanceVoulue } from '@/lib/sis/colles-seances';
import { bornesOuvrees, retraitsDeColle, type Intervalle } from '@/lib/sis/colles-dates';
import { remplaceLesSeances } from '@/lib/sis/temps-calcul';
import { comportementsEnBase } from '@/lib/sis/natures-en-base';
import { NATURE_DE_LA_COLLE, type NatureDeColloscope } from '@/lib/sis/natures';
import { cohortesParNomDe, groupesDesEleves, groupesPortesDe, serieDe } from '@/lib/sis/groupes-de-serie';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/**
 * **La cohorte d'un groupe de la rotation.** La vérification l'a déjà
 * garanti : un groupe que la série ne porte pas ne passe pas. S'il manquait
 * ici, c'est une erreur de programme, pas une saisie.
 */
function cohorteDe(parNom: Map<string, string> | undefined, groupe: string): string {
  const id = parNom?.get(groupe);
  if (!id) throw new Error(`Le groupe « ${groupe} » n’est pas une cohorte de la série.`);
  return id;
}

/**
 * **Les groupes qu'un colloscope peut nommer**, par nom : ceux de la série de
 * la classe, puis ceux que sa rotation nomme déjà et ceux de sa série — un
 * colloscope du trimestre peut tourner sur deux séries (0.22.23, lot 3).
 */
async function cohortesDuColloscope(tx: Base | Tx, colloscopeId: string, nature: NatureDeColloscope, classeId: string, annee: string) {
  const [parNom, siennes] = await Promise.all([
    cohortesParNomDe(tx, nature, classeId, annee),
    tx.execute(sql`
      SELECT c.nom, c.id FROM cohortes c
      WHERE c.serie_id = (SELECT serie_id FROM colloscopes WHERE id = ${colloscopeId})
         OR c.id IN (SELECT r.cohorte_id FROM colles_rotation r JOIN colles_lignes l ON l.id = r.ligne_id WHERE l.colloscope_id = ${colloscopeId})`)
  ]);
  for (const r of siennes as unknown as Array<{ nom: string; id: string }>) parNom.set(r.nom, r.id);
  return parNom;
}

export async function contexteColloscope(base: Base, annee: string, nature: NatureDeColloscope = NATURE_DE_LA_COLLE): Promise<ContexteColloscope> {
  const [lesClasses, portes, colleurs, memoire] = await Promise.all([
    base.select({ id: classes.id, nom: classes.nom, annee: classes.annee }).from(classes).where(and(eq(classes.annee, annee))),
    // Cohortes ou inscription, selon la classe (0.14, lot 2).
    base
      .selectDistinct({ classeId: groupesDeSerie.classeId, groupe: groupesDeSerie.groupe })
      .from(groupesDeSerie)
      .where(and(eq(groupesDeSerie.annee, annee), eq(groupesDeSerie.nature, nature))),
    // Les colleurs possibles : les enseignants du centre, extérieurs compris.
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(and(eq(personnes.statut, 'enseignant')))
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
 * **Écrit une feuille prête**, en remplaçant le dernier colloscope de la
 * classe. Les rattrapages et les évaluations ne pointent pas ces lignes :
 * ils survivent.
 */
export async function ecrireColloscope(
  tx: Tx,
  lue: FeuilleLue,
  verifiee: FeuilleVerifiee,
  colleurs: ColleurRapproche[],
  par: string,
  nature: NatureDeColloscope = NATURE_DE_LA_COLLE
): Promise<void> {
  const classe = verifiee.classe!;
  const colleurDe = new Map(colleurs.map((c) => [c.ecrit, c.personne?.id ?? null]));
  // La série de la classe pour cette nature, quand elle existe (0.14) : la rotation la désigne.
  const serie = await serieDe(tx, nature, classe.id, classe.annee);

  // Le dernier seul se remplace : ceux des trimestres d'avant gardent leurs créneaux, et leurs notes (0.22.23, lot 3).
  const [dernier] = await tx
    .select({ id: colloscopes.id, debutLe: colloscopes.debutLe })
    .from(colloscopes)
    .where(and(eq(colloscopes.classeId, classe.id), eq(colloscopes.annee, classe.annee), eq(colloscopes.nature, nature)))
    .orderBy(sql`${colloscopes.debutLe} DESC NULLS LAST`)
    .limit(1);
  if (dernier) await tx.delete(colloscopes).where(eq(colloscopes.id, dernier.id));

  const colloscopeId = crypto.randomUUID();
  await tx.insert(colloscopes).values({
    id: colloscopeId,
    debutLe: dernier?.debutLe ?? null,
    classeId: classe.id,
    annee: classe.annee,
    colonnes: lue.colonnes,
    importeLe: new Date(),
    modifieLe: new Date(),
    importePar: par,
    serieId: serie?.serieId ?? null,
    nature
  });

  for (const ligne of lue.lignes) {
    const ligneId = crypto.randomUUID();
    await tx.insert(collesLignes).values({ id: ligneId, colloscopeId, rang: ligne.rang });
    await tx.insert(collesRotation).values(ligne.rotation.map((groupe, i) => ({ ligneId, colonne: i + 1, cohorteId: cohorteDe(serie?.cohortes, groupe) })));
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

export interface CreneauDeLaLigne {
  id: string;
  position: number;
  matiereId: string;
  matiere: string;
  colleurId: string | null;
  colleur: string | null;
  jour: number | null;
  debut: string | null;
  salle: string | null;
}

export interface ColloscopeLu {
  id: string;
  classeId: string;
  /** Son premier jour ; vide : depuis le début de l'année (0.22.23, lot 3). */
  debutLe: string | null;
  /** Son dernier jour, la veille du colloscope suivant de la classe ; vide : jusqu'à la fin de l'année. */
  finLe: string | null;
  /** `colle` | `simulation`. */
  nature: NatureDeColloscope;
  classe: string;
  colonnes: number;
  importeLe: Date;
  modifieLe: Date | null;
  integreLe: Date | null;
  publieLe: Date | null;
  /** Les groupes que portent les élèves de la classe : ce que la rotation peut nommer. */
  groupes: string[];
  lignes: Array<{ id: string; rang: number; rotation: string[]; creneaux: CreneauDeLaLigne[] }>;
  /** Le nom de chaque groupe que la rotation nomme, et sa cohorte. */
  cohortes: Map<string, string>;
}

/**
 * **Lequel lire, quand une classe en a plusieurs** (0.22.23, lot 3) : celui
 * en vigueur le jour `au` ; tous ; ou, par défaut, le dernier.
 */
export interface QuelColloscope {
  au?: string;
  tous?: boolean;
}

/** Le colloscope en vigueur ce jour-là, parmi ceux d'une classe. */
export const enVigueur = (k: Pick<ColloscopeLu, 'debutLe' | 'finLe'>, jour: string) =>
  (!k.debutLe || k.debutLe <= jour) && (!k.finLe || jour <= k.finLe);

/** Les colloscopes de l'année, pour l'écran : un par classe, sauf `tous`. */
export async function colloscopesDeLAnnee(
  base: Base | Tx,
  annee: string,
  nature: NatureDeColloscope = NATURE_DE_LA_COLLE,
  quel: QuelColloscope = {}
): Promise<ColloscopeLu[]> {
  const toutes = await base
    .select({
      id: colloscopes.id,
      debutLe: colloscopes.debutLe,
      // Par la classe jointe : un colloscope de colles en a toujours une.
      classeId: classes.id,
      classe: classes.nom,
      colonnes: colloscopes.colonnes,
      importeLe: colloscopes.importeLe,
      modifieLe: colloscopes.modifieLe,
      integreLe: colloscopes.integreLe,
      publieLe: colloscopes.publieLe
    })
    .from(colloscopes)
    .innerJoin(classes, eq(classes.id, colloscopes.classeId))
    .where(and(eq(colloscopes.annee, annee), eq(colloscopes.nature, nature)))
    .orderBy(asc(classes.nom), sql`${colloscopes.debutLe} ASC NULLS FIRST`);
  // Chacun court jusqu'à la veille du suivant de sa classe.
  const bornees = toutes.map((t, i) => {
    const suivant = toutes[i + 1]?.classeId === t.classeId ? toutes[i + 1] : undefined;
    return { ...t, debutLe: t.debutLe ? String(t.debutLe).slice(0, 10) : null, finLe: suivant?.debutLe ? jourDecale(String(suivant.debutLe).slice(0, 10), -1) : null };
  });
  const tetes = quel.tous
    ? bornees
    : bornees.filter((t, i) => (quel.au ? enVigueur(t, quel.au) : bornees[i + 1]?.classeId !== t.classeId));
  if (!tetes.length) return [];

  const lignes = await base
    .select({ id: collesLignes.id, colloscopeId: collesLignes.colloscopeId, rang: collesLignes.rang })
    .from(collesLignes)
    .where(inArray(collesLignes.colloscopeId, tetes.map((t) => t.id)))
    .orderBy(asc(collesLignes.rang));
  const ids = lignes.map((l) => l.id);
  const [rotations, creneaux] = ids.length
    ? await Promise.all([
        // Le nom d'un groupe se lit chez sa cohorte (0.14) : la rotation ne le recopie pas.
        base
          .select({ ligneId: collesRotation.ligneId, colonne: collesRotation.colonne, groupe: cohortes.nom, cohorteId: cohortes.id })
          .from(collesRotation)
          .innerJoin(cohortes, eq(cohortes.id, collesRotation.cohorteId))
          .where(inArray(collesRotation.ligneId, ids))
          .orderBy(asc(collesRotation.colonne)),
        base
          .select({
            id: collesCreneaux.id,
            ligneId: collesCreneaux.ligneId,
            position: collesCreneaux.position,
            matiereId: collesCreneaux.matiereId,
            matiere: matieres.nomCourt,
            colleurId: collesCreneaux.colleurId,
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
  const groupes = await Promise.all(tetes.map((t) => groupesPortesDe(base, nature, t.classeId, annee)));

  return tetes.map((t, i) => ({
    id: t.id,
    classeId: t.classeId,
    debutLe: t.debutLe,
    finLe: t.finLe,
    nature,
    classe: t.classe,
    colonnes: t.colonnes,
    importeLe: t.importeLe,
    modifieLe: t.modifieLe,
    integreLe: t.integreLe,
    publieLe: t.publieLe,
    groupes: groupes[i],
    cohortes: new Map(rotations.filter((r) => lignes.some((l) => l.id === r.ligneId && l.colloscopeId === t.id)).map((r) => [r.groupe, r.cohorteId])),
    lignes: lignes
      .filter((l) => l.colloscopeId === t.id)
      .map((l) => ({
        id: l.id,
        rang: l.rang,
        // Une case vide reste à sa place : la colonne d'après ne glisse pas (ECS1 au T2, une colonne sur quatre vide).
        rotation: Array.from({ length: t.colonnes }, (_, c) => rotations.find((r) => r.ligneId === l.id && r.colonne === c + 1)?.groupe ?? ''),
        creneaux: creneaux
          .filter((c) => c.ligneId === l.id)
          .map((c) => ({
            id: c.id,
            position: c.position,
            matiereId: c.matiereId,
            matiere: c.matiere,
            colleurId: c.colleurId,
            // Le nom seul : la civilité ne se garde nulle part.
            colleur: c.nom ? `${c.nom} ${c.prenom}` : null,
            jour: c.jour,
            debut: c.debut,
            salle: c.salle
          }))
      }))
  }));
}

/**
 * **Les matières de colle** : celles de la grille des colles de l'année, et
 * celles qu'un colloscope porte déjà. Un créneau ne se pose que dans l'une
 * d'elles.
 */
export async function matieresDeColle(base: Base, annee: string): Promise<Array<{ id: string; nom: string }>> {
  const [grille, portees] = await Promise.all([
    base.selectDistinct({ id: grilleColles.matiereId }).from(grilleColles).where(eq(grilleColles.annee, annee)),
    base.selectDistinct({ id: collesCreneaux.matiereId }).from(collesCreneaux)
  ]);
  const ids = [...new Set([...grille, ...portees].map((m) => m.id))];
  if (!ids.length) return [];

  return base.select({ id: matieres.id, nom: matieres.nomCourt }).from(matieres).where(inArray(matieres.id, ids)).orderBy(asc(matieres.nomCourt));
}

/**
 * **Les colleurs possibles, avec les matières de colle qu'ils peuvent
 * coller** : un enseignant affecté à la matière, quelle que soit l'année, ou
 * qui la colle déjà dans un colloscope — un colleur extérieur n'a aucune
 * affectation, et l'import l'a reconnu. Qui n'enseigne aucune matière de
 * colle n'est pas proposé.
 */
export async function colleursDesMatieres(
  base: Base,
  deColle: ReadonlySet<string>
): Promise<Array<{ id: string; nom: string; matieres: string[] }>> {
  const [gens, affectes, colleurs] = await Promise.all([
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(personnes)
      .where(and(eq(personnes.statut, 'enseignant')))
      .orderBy(asc(personnes.nom), asc(personnes.prenom)),
    base
      .selectDistinct({ personneId: affectations.personneId, matiereId: affectations.matiereId })
      .from(affectations)
      .where(isNotNull(affectations.matiereId)),
    base
      .selectDistinct({ personneId: collesCreneaux.colleurId, matiereId: collesCreneaux.matiereId })
      .from(collesCreneaux)
      .where(isNotNull(collesCreneaux.colleurId))
  ]);

  const parPersonne = new Map<string, Set<string>>();
  for (const l of [...affectes, ...colleurs]) {
    if (!deColle.has(l.matiereId as string)) continue;
    (parPersonne.get(l.personneId as string) ?? parPersonne.set(l.personneId as string, new Set()).get(l.personneId as string)!).add(
      l.matiereId as string
    );
  }

  return gens
    .filter((p) => parPersonne.has(p.id))
    .map((p) => ({ id: p.id, nom: `${p.nom} ${p.prenom}`, matieres: [...parPersonne.get(p.id)!].sort() }));
}

/** Ce qu'il faut savoir d'une ligne pour la corriger. `null` : inconnue. */
export async function laLigne(base: Base, ligneId: string) {
  const [l] = await base
    .select({
      colloscopeId: colloscopes.id,
      classeId: colloscopes.classeId,
      annee: colloscopes.annee,
      nature: colloscopes.nature,
      colonnes: colloscopes.colonnes,
      rang: collesLignes.rang
    })
    .from(collesLignes)
    .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
    .where(eq(collesLignes.id, ligneId))
    .limit(1);
  // Une ligne des simulations (0.33) n'est pas d'une classe : elle s'écrit ailleurs.
  if (!l?.classeId) return null;

  const creneaux = await base.select({ id: collesCreneaux.id }).from(collesCreneaux).where(eq(collesCreneaux.ligneId, ligneId));
  return { ...l, classeId: l.classeId, creneaux: new Set(creneaux.map((c) => c.id)) };
}

/**
 * **Écrit une ligne corrigée.** Les créneaux gardés gardent leur
 * identifiant — les séances intégrées y renvoient ; un créneau retiré relâche
 * les siennes, qu'*Intégrer* retirera. **Corriger dépublie** la classe : ses
 * élèves ont reçu un colloscope qui n'est plus celui-ci.
 */
export async function corrigerLaLigne(tx: Tx, ligneId: string, colloscopeId: string, ligne: LigneCorrigee): Promise<void> {
  const [k] = await tx
    .select({ classeId: colloscopes.classeId, annee: colloscopes.annee, nature: colloscopes.nature })
    .from(colloscopes)
    .where(eq(colloscopes.id, colloscopeId));
  if (!k.classeId) throw new Error('Une ligne des simulations ne se corrige pas comme une ligne de colles.');
  const parNom = await cohortesDuColloscope(tx, colloscopeId, k.nature as NatureDeColloscope, k.classeId, k.annee);
  await tx.delete(collesRotation).where(eq(collesRotation.ligneId, ligneId));
  const cases = ligne.rotation.flatMap((groupe, i) => (groupe ? [{ ligneId, colonne: i + 1, cohorteId: cohorteDe(parNom, groupe) }] : []));
  if (cases.length) await tx.insert(collesRotation).values(cases);

  const gardes = ligne.creneaux.map((c) => c.id).filter((id): id is string => !!id);
  const partis = await tx.select({ id: collesCreneaux.id }).from(collesCreneaux).where(eq(collesCreneaux.ligneId, ligneId));
  const aRetirer = partis.map((p) => p.id).filter((id) => !gardes.includes(id));
  if (aRetirer.length) await tx.delete(collesCreneaux).where(inArray(collesCreneaux.id, aRetirer));

  // Les positions se renumérotent : on les écarte d'abord, l'unicité
  // (ligne, position) se vérifiant ligne par ligne.
  if (gardes.length) {
    await tx
      .update(collesCreneaux)
      .set({ position: sql`${collesCreneaux.position} + 1000` })
      .where(inArray(collesCreneaux.id, gardes));
  }

  for (const [i, c] of ligne.creneaux.entries()) {
    const valeurs = { position: i + 1, matiereId: c.matiereId, colleurId: c.colleurId, jour: c.jour, debut: c.debut, salle: c.salle };
    if (c.id) await tx.update(collesCreneaux).set(valeurs).where(eq(collesCreneaux.id, c.id));
    else await tx.insert(collesCreneaux).values({ id: crypto.randomUUID(), ligneId, ...valeurs });
  }

  await tx
    .update(colloscopes)
    .set({ modifieLe: new Date(), publieLe: null, publiePar: null })
    .where(eq(colloscopes.id, colloscopeId));
}

/**
 * **Ajoute une colle** (0.22.3) : un créneau à la ligne qui porte déjà sa
 * rotation, ou une ligne neuve, au rang suivant. Comme une correction,
 * **l'ajout dépublie** la classe.
 */
export async function ajouterLaColle(
  tx: Tx,
  colloscope: { id: string; classeId: string; annee: string; nature: NatureDeColloscope },
  ligneId: string | null,
  rotation: string[],
  colle: ColleAjoutee
): Promise<{ ligneId: string; creneauId: string }> {
  const k = { id: colloscope.id };

  let ligne = ligneId;
  if (!ligne) {
    const parNom = await cohortesDuColloscope(tx, k.id, colloscope.nature, colloscope.classeId, colloscope.annee);
    const [{ rang }] = await tx
      .select({ rang: sql<number>`coalesce(max(${collesLignes.rang}), 0)::int` })
      .from(collesLignes)
      .where(eq(collesLignes.colloscopeId, k.id));
    ligne = crypto.randomUUID();
    await tx.insert(collesLignes).values({ id: ligne, colloscopeId: k.id, rang: rang + 1 });
    const cases = rotation.flatMap((groupe, i) => (groupe ? [{ ligneId: ligne!, colonne: i + 1, cohorteId: cohorteDe(parNom, groupe) }] : []));
    if (cases.length) await tx.insert(collesRotation).values(cases);
  }

  const [{ position }] = await tx
    .select({ position: sql<number>`coalesce(max(${collesCreneaux.position}), 0)::int` })
    .from(collesCreneaux)
    .where(eq(collesCreneaux.ligneId, ligne));
  const creneauId = crypto.randomUUID();
  await tx.insert(collesCreneaux).values({ id: creneauId, ligneId: ligne, position: position + 1, ...colle.creneau });

  await tx.update(colloscopes).set({ modifieLe: new Date(), publieLe: null, publiePar: null }).where(eq(colloscopes.id, k.id));
  return { ligneId: ligne, creneauId };
}

/**
 * **Une colle a servi** (0.03.3, lot C1) : un appel, une absence, une entrée
 * du cahier, ou ce que le colleur range par créneau et semaine — évaluation,
 * planche, dépôt, clôture, publication des rapports.
 */
const aServiALaColle = sql<boolean>`(
  EXISTS (SELECT 1 FROM presences pr WHERE pr.seance_id = ${seances.id})
  OR EXISTS (SELECT 1 FROM cahier_entrees ce WHERE ce.seance_id = ${seances.id})
  OR EXISTS (SELECT 1 FROM colles_evaluations x WHERE x.creneau_id = ${seances.creneauColleId} AND x.semaine = date_trunc('week', ${seances.debut})::date)
  OR EXISTS (SELECT 1 FROM colles_planches x WHERE x.creneau_id = ${seances.creneauColleId} AND x.semaine = date_trunc('week', ${seances.debut})::date)
  OR EXISTS (SELECT 1 FROM colles_depots x WHERE x.creneau_id = ${seances.creneauColleId} AND x.semaine = date_trunc('week', ${seances.debut})::date)
  OR EXISTS (SELECT 1 FROM colles_clotures x WHERE x.creneau_id = ${seances.creneauColleId} AND x.semaine = date_trunc('week', ${seances.debut})::date)
  OR EXISTS (SELECT 1 FROM colles_publications x WHERE x.creneau_id = ${seances.creneauColleId} AND x.semaine = date_trunc('week', ${seances.debut})::date)
)`;

/** **La colle de ce créneau, cette semaine, a-t-elle servi ?** Elle ne se reprogramme plus. */
export async function colleAServi(base: Base, creneauId: string, lundi: string): Promise<boolean> {
  const [s] = await base
    .select({ servi: aServiALaColle, appelLe: seances.appelLe })
    .from(seances)
    .where(and(eq(seances.creneauColleId, creneauId), sql`date_trunc('week', ${seances.debut})::date = ${lundi}::date`));
  return !!s && (!!s.servi || !!s.appelLe);
}

export class IntegrationImpossible extends Error {
  constructor(readonly code: 'fenetre_absente') {
    super(code);
    this.name = 'IntegrationImpossible';
  }
}

/** Les périodes de ces natures attachées à une classe, en jours muraux. */
async function periodesDeLaClasse(base: Base | Tx, classeId: string, annee: string, natures: string[]) {
  return base
    .select({ debut: periodes.debutLe, fin: periodes.finLe, type: periodes.type })
    .from(periodes)
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .where(and(eq(periodesClasses.classeId, classeId), eq(periodes.annee, annee), inArray(periodes.type, natures)))
    .orderBy(asc(periodes.debutLe));
}

/**
 * Ce que les colles sautent : les natures qui interrompent — vacances et
 * semaines de concentration (Sadik, 27 sept.), concours blancs (29 sept.),
 * et celles que la direction ajoute (0.03.10). Chacune retire à sa façon :
 * `retraitsDeColle`.
 */

/**
 * **Les semaines de colle d'une classe, et ce qui les retire** (0.03.3) — les
 * bornes de son niveau, moins les périodes spéciales ; ce qui retire une
 * colle d'une semaine comptée (un jour férié) ; ce qui prend son créneau
 * (un DS qui remplace). Sans bornes, les périodes de colle publiées dans
 * l'Agenda, comme avant : le code tolère les deux formes.
 */
export async function fenetresDeLaClasse(
  base: Base | Tx,
  classeId: string,
  annee: string
): Promise<{ fenetres: Intervalle[]; retraits: Intervalle[]; remplacantes: Remplacante[] }> {
  // Ce que les colles sautent : les natures qui interrompent, réglées par la direction (0.03.10).
  const c = await comportementsEnBase(base);
  const [[bornes], publiees, exclusions, autres] = await Promise.all([
    base
      .select({ debut: colloscopesBornes.debutLe, fin: colloscopesBornes.finLe })
      .from(colloscopesBornes)
      .innerJoin(classes, and(eq(classes.niveau, colloscopesBornes.niveau), eq(classes.annee, colloscopesBornes.annee)))
      .where(and(eq(classes.id, classeId), eq(colloscopesBornes.annee, annee)))
      .limit(1),
    periodesDeLaClasse(base, classeId, annee, ['colloscope']),
    periodesDeLaClasse(base, classeId, annee, [...c.interrompent]),
    base
      .select({ type: periodes.type, etat: periodes.etat, remplace: periodes.remplace, debutLe: periodes.debutLe, finLe: periodes.finLe, heureDebut: periodes.heureDebut, heureFin: periodes.heureFin })
      .from(periodes)
      .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
      .where(and(eq(periodesClasses.classeId, classeId), eq(periodes.annee, annee)))
  ]);
  return {
    fenetres: bornes ? [bornesOuvrees(bornes)] : publiees.map(({ debut, fin }) => ({ debut, fin })),
    retraits: retraitsDeColle(exclusions),
    remplacantes: autres.filter((p) => remplaceLesSeances(p, c))
  };
}

/**
 * **Les semaines de colle d'un colloscope** (0.22.23, lot 3) : celles de sa
 * classe, entre son premier et son dernier jour. Sa rotation part de sa
 * première semaine.
 */
export async function fenetresDuColloscope(base: Base | Tx, colloscope: Pick<ColloscopeLu, 'classeId' | 'debutLe' | 'finLe'>, annee: string) {
  const f = await fenetresDeLaClasse(base, colloscope.classeId, annee);
  const fenetres = f.fenetres
    .map((x) => ({
      debut: colloscope.debutLe && colloscope.debutLe > x.debut ? colloscope.debutLe : x.debut,
      fin: colloscope.finLe && colloscope.finLe < x.fin ? colloscope.finLe : x.fin
    }))
    .filter((x) => x.debut <= x.fin);
  return { ...f, fenetres };
}

/** Les colles reprogrammées de ces créneaux, toutes semaines (0.03.3, lot C3). */
export async function reprogrammationsDe(base: Base | Tx, creneauIds: string[]): Promise<Reprogrammation[]> {
  if (!creneauIds.length) return [];
  return base
    .select({
      creneauId: collesReprogrammations.creneauId,
      semaine: collesReprogrammations.semaine,
      annulee: collesReprogrammations.annulee,
      jour: collesReprogrammations.jour,
      debut: collesReprogrammations.debut,
      salle: collesReprogrammations.salle,
      colleurId: collesReprogrammations.colleurId
    })
    .from(collesReprogrammations)
    .where(inArray(collesReprogrammations.creneauId, creneauIds));
}

const creneauxDe = (colloscope: ColloscopeLu) => colloscope.lignes.flatMap((l) => l.creneaux.map((c) => c.id));

export interface ColleNommee extends ColleDatee {
  matiere: string;
  colleur: string | null;
}

/**
 * **Les colles datées d'une classe** : la semaine demandée, et celles de
 * l'année qui tombent un jour de vacances — à rattraper. Sans période de
 * colle, rien ne se date.
 */
export async function collesDeLaClasse(base: Base, colloscope: ColloscopeLu, annee: string, semaine: Intervalle) {
  const [{ fenetres, retraits, remplacantes }, reprogrammations, issues] = await Promise.all([
    fenetresDuColloscope(base, colloscope, annee),
    reprogrammationsDe(base, creneauxDe(colloscope)),
    issuesDe(base, creneauxDe(colloscope))
  ]);
  const issueDe = new Map(issues.map((i) => [`${i.creneauId}|${i.semaine}`, i.issue]));
  const noms = new Map(colloscope.lignes.flatMap((l) => l.creneaux).map((c) => [c.id, c]));
  // Un remplaçant n'est pas forcément colleur de la classe : son nom se lit à part.
  const autres = [...new Set(reprogrammations.map((r) => r.colleurId).filter((id): id is string => !!id))];
  const lus = autres.length
    ? await base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, autres))
    : [];
  const remplacants = new Map(lus.map((p) => [p.id, [p.prenom, p.nom].filter(Boolean).join(' ')]));
  const nommer = (d: ColleDatee): ColleNommee => {
    const prevu = noms.get(d.creneauId);
    const colleur = d.colleurId === prevu?.colleurId ? (prevu?.colleur ?? null) : d.colleurId ? (remplacants.get(d.colleurId) ?? null) : null;
    return { ...d, matiere: prevu?.matiere ?? '', colleur };
  };

  return {
    sansPeriode: fenetres.length === 0,
    semaine: collesDatees(colloscope, fenetres, retraits, { entre: semaine, reprogrammations, remplacantes }).map(nommer),
    aRattraper: collesDatees(colloscope, fenetres, retraits, { reprogrammations, remplacantes })
      .filter((d) => d.etat === 'en_vacances' || d.etat === 'remplacee')
      .map((d) => ({ ...nommer(d), issue: issueDe.get(`${d.creneauId}|${d.lundi}`) ?? null }))
  };
}

/** Les issues des colles à rattraper de ces créneaux (0.22.24). */
async function issuesDe(base: Base, creneauIds: string[]) {
  if (!creneauIds.length) return [];
  return base
    .select({ creneauId: collesIssues.creneauId, semaine: collesIssues.semaine, issue: collesIssues.issue })
    .from(collesIssues)
    .where(inArray(collesIssues.creneauId, creneauIds));
}

/**
 * **Mentionner l'issue d'une colle à rattraper** (0.22.24) : rattrapée,
 * abandonnée, ou rien — elle redevient à rattraper. Le créneau doit être du
 * colloscope, et la colle de cette semaine-là à rattraper.
 */
export async function mentionnerLIssue(
  base: Base,
  colloscope: ColloscopeLu,
  annee: string,
  q: { creneauId: string; semaine: string; issue: IssueDeColle | null; par: string }
): Promise<boolean> {
  const { aRattraper } = await collesDeLaClasse(base, colloscope, annee, { debut: q.semaine, fin: q.semaine });
  if (!aRattraper.some((c) => c.creneauId === q.creneauId && c.lundi === q.semaine)) return false;
  if (!q.issue) {
    await base.delete(collesIssues).where(and(eq(collesIssues.creneauId, q.creneauId), eq(collesIssues.semaine, q.semaine)));
    return true;
  }
  const ligne = { issue: q.issue, par: q.par, le: new Date() };
  await base
    .insert(collesIssues)
    .values({ creneauId: q.creneauId, semaine: q.semaine, ...ligne })
    .onConflictDoUpdate({ target: [collesIssues.creneauId, collesIssues.semaine], set: ligne });
  return true;
}

/**
 * **Les élèves d'une classe et leur groupe de colle** (0.03.5) : la vue
 * *Par élève* rapproche chacun des colles de son groupe. Le groupe est celui
 * d'aujourd'hui — la série ne garde pas d'historique.
 */
export async function elevesEtGroupes(base: Base, classeId: string, annee: string) {
  const [lus, groupes] = await Promise.all([
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .where(and(eq(inscriptions.classeId, classeId), eq(inscriptions.annee, annee)))
      .orderBy(asc(personnes.nom), asc(personnes.prenom)),
    groupesDesEleves(base, 'colle', classeId, annee)
  ]);
  return lus.map((e) => ({ id: e.id, nom: nomAffiche(e.prenom, e.nom), groupe: groupes.get(e.id) ?? null }));
}

/**
 * **Intégrer le colloscope d'une classe** : les séances `colle` de la classe
 * deviennent celles que le colloscope et l'Agenda demandent, ni plus ni
 * moins, **dans la portée du geste** — l'année à partir de maintenant, ou une
 * semaine (0.03.3, lot C1). `integrer: false` les retire. Ce qui a servi
 * reste, détaché. `apercu` calcule sans écrire. Rend le rapprochement.
 */
export async function integrerLeColloscope(
  base: Base | Tx,
  colloscope: ColloscopeLu,
  annee: string,
  integrer: boolean,
  { portee, apercu = false, reprogrammations }: { portee?: PorteeDeColle; apercu?: boolean; reprogrammations?: Reprogrammation[] } = {}
): Promise<Rapprochement> {
  let voulues: SeanceVoulue[] = [];

  if (integrer) {
    // Les périodes de colle de la classe, d'où qu'elles aient été corrigées :
    // Colloscope ou Agenda, ce sont les mêmes lignes.
    const { fenetres, retraits, remplacantes } = await fenetresDuColloscope(base, colloscope, annee);
    if (fenetres.length === 0) throw new IntegrationImpossible('fenetre_absente');
    // L'aperçu d'une reprogrammation apporte la sienne, pas encore écrite.
    voulues = seancesVoulues(colloscope, fenetres, retraits, { remplacantes, reprogrammations: reprogrammations ?? (await reprogrammationsDe(base, creneauxDe(colloscope))) });
  }

  return base.transaction(async (tx) => {
    const parNom = new Map([...(await cohortesParNomDe(tx, colloscope.nature, colloscope.classeId, annee)), ...colloscope.cohortes]);
    const posees = await tx
      .select({
        id: seances.id,
        debut: seances.debut,
        fin: seances.fin,
        matiereId: seances.matiereId,
        groupeColle: cohortes.nom,
        colleurId: seances.colleurId,
        salle: seances.salle,
        creneauColleId: seances.creneauColleId,
        appelLe: seances.appelLe,
        detachee: seances.detachee,
        porte: aServiALaColle
      })
      .from(seances)
      .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
      // Une séance de rattrapage (0.22.16) vient de l'Agenda, non du colloscope : le recalcul ne la voit pas.
      .where(
        and(
          eq(seances.classeId, colloscope.classeId),
          eq(seances.annee, annee),
          eq(seances.type, colloscope.nature),
          isNull(seances.periodeId),
          // Les séances de ses jours seuls : celles d'un autre trimestre sont à son colloscope (0.22.23, lot 3).
          colloscope.debutLe ? sql`${seances.debut} >= ${colloscope.debutLe}::date` : undefined,
          colloscope.finLe ? sql`${seances.debut} < ${colloscope.finLe}::date + 1` : undefined
        )
      );

    const r = rapprocher(
      voulues,
      posees.map((p) => ({ ...p, figee: !!p.appelLe || p.detachee || !!p.porte })),
      portee
    );
    if (apercu) return r;

    if (r.retirer.length) await tx.delete(seances).where(inArray(seances.id, r.retirer));
    if (r.detacher.length) {
      await tx.update(seances).set({ detachee: true, creneauColleId: null }).where(inArray(seances.id, r.detacher));
    }
    for (const { id, voulue: v } of r.corriger) {
      await tx
        .update(seances)
        .set({ debut: v.debut, fin: v.fin, matiereId: v.matiereId, colleurId: v.colleurId, salle: v.salle, creneauColleId: v.creneauId, cohorteId: parNom.get(v.groupeColle) ?? null })
        .where(eq(seances.id, id));
    }
    const neuves = r.poser.map(() => crypto.randomUUID());
    for (let i = 0; i < r.poser.length; i += 500) {
      await tx.insert(seances).values(
        r.poser.slice(i, i + 500).map((v, j) => ({
          id: neuves[i + j],
          type: colloscope.nature,
          annee,
          classeId: colloscope.classeId,
          matiereId: v.matiereId,
          debut: v.debut,
          fin: v.fin,
          salle: v.salle,
          colleurId: v.colleurId,
          cohorteId: parNom.get(v.groupeColle) ?? null,
          creneauColleId: v.creneauId
        }))
      );
    }
    // La séance porte ses élèves (0.22.23) : ceux du groupe, au moment où elle se pose ou se corrige.
    await poserLesElevesDesSeances(tx, [...neuves, ...r.corriger.map((c) => c.id)]);

    // Une semaine seule ne dit rien de l'année.
    if (!portee?.au) {
      await tx
        .update(colloscopes)
        .set({ integreLe: integrer ? new Date() : null })
        .where(eq(colloscopes.id, colloscope.id));
    }

    return r;
  });
}

/**
 * **La portée d'*Intégrer*** (0.03.3, lot C1) : l'année à partir de l'heure
 * du geste ; ou la semaine de `lundi`, sans ce qui en est déjà passé.
 */
export function porteeDuGeste(maintenant: string, lundi?: string): PorteeDeColle {
  if (!lundi) return { depuis: maintenant };
  const au = jourDecale(lundi, 6);
  return { depuis: maintenant > lundi ? maintenant : lundi, au };
}

/** Le rapprochement, dans la forme de l'aperçu de l'emploi du temps : il se lit dans la même fenêtre. */
export function bilanDeColle(classe: string, r: Rapprochement, portee: PorteeDeColle) {
  return {
    classes: [{ classe, posees: r.poser.length, retirees: r.retirer.length, corrigees: r.corriger.length, preservees: r.detacher.length }],
    chevauchements: [],
    portee: { du: portee.depuis.slice(0, 10), au: portee.au ?? null },
    // Une colle qui bouge se voit d'un colleur et d'un groupe : tout changement se confirme.
    confirmer: r.poser.length + r.retirer.length + r.corriger.length + r.detacher.length > 0
  };
}

/**
 * **Les colles suivent l'Agenda** (0.03.3) : une vacance, une
 * concentration, un concours blanc ou un DS posé, corrigé ou retiré
 * recalcule les colles intégrées de ses classes, comme l'emploi du temps.
 * **Jusqu'à la fin de l'année** : une semaine de colle en moins décale la
 * rotation de toutes les suivantes. Jamais avant `depuis`. Rend, par classe,
 * le rapprochement appliqué.
 */
export async function recalculerLesColles(
  tx: Base | Tx,
  classeIds: string[],
  annee: string,
  depuis: string
): Promise<Array<{ classe: string; r: Rapprochement }>> {
  const touches = (await colloscopesDeLAnnee(tx, annee, NATURE_DE_LA_COLLE, { tous: true })).filter((k) => k.integreLe && classeIds.includes(k.classeId));
  const bilan: Array<{ classe: string; r: Rapprochement }> = [];
  for (const k of touches) {
    try {
      bilan.push({ classe: k.classe, r: await integrerLeColloscope(tx, k, annee, true, { portee: { depuis } }) });
    } catch (e) {
      // Sans semaines de colle, il n'y a rien à suivre.
      if (!(e instanceof IntegrationImpossible)) throw e;
    }
  }
  return bilan;
}

