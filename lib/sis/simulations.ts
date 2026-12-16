/**
 * **Les simulations de l'oral** (chantier 0.33) — un calendrier par niveau :
 * des cartes de créneaux, une par professeur, et le programme décidé
 * semaine par semaine par le superstaff (un créneau, un élève).
 *
 * Le modèle est celui des colles : le colloscope des simulations est d'un
 * niveau (`colloscopes.niveau`, sans classe), une carte est une ligne, ses
 * créneaux sont des créneaux de colle — planches, évaluation et rapports
 * les suivent sans rien dupliquer. **Chaque élève a son groupe** : une
 * cohorte à lui seul, dans la série *Simulations <niveau>* ; la séance le
 * désigne, et paraît d'elle-même là où paraissent ses colles.
 *
 * Heures murales : `AAAA-MM-JJ HH:MM:SS`, sans fuseau.
 */
import { poserLesElevesDesSeances, seancesDeLEleve } from '@/lib/sis/eleves-de-la-seance';
import { and, asc, eq, gte, inArray, isNull, lt, notInArray, or, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  cohortes,
  cohortesClasses,
  cohortesMembres,
  cohortesSeries,
  collesClotures,
  collesCreneaux,
  collesLignes,
  colloscopes,
  inscriptions,
  matieres,
  periodes,
  periodesClasses,
  personnes,
  seances,
  simulationsSemaines
} from '@/db/schema';
import { jourDeLaColle, lundiDe } from '@/lib/sis/colles-dates';
import { finDUneHeure } from '@/lib/sis/colles-seances';
import { jourDecale } from '@/lib/sis/recurrence';
import { NATURE_DE_LA_SIMULATION, NATURES_DE_COLLOSCOPE } from '@/lib/sis/natures';
import { comportementsEnBase, motDeLaNature } from '@/lib/sis/natures-en-base';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

export class SimulationRefusee extends Error {
  constructor(readonly code: 'creneau_introuvable' | 'creneau_incomplet' | 'eleve_hors_niveau' | 'seance_tenue' | 'carte_invalide' | 'creneau_servi') {
    super(code);
    this.name = 'SimulationRefusee';
  }
}

// ------------------------------------------------------------------- purs

/** L'échéance du programme d'une semaine : le samedi 14 h qui la précède (Sadik, 9 oct.). Pur. */
export function echeanceDuProgramme(semaine: string): string {
  return `${jourDecale(semaine, -2)} 14:00`;
}

/** Le début et la fin murale d'un créneau, une semaine donnée. Pur. */
export function horaireDuCreneau(semaine: string, jour: number, debut: string): { debut: string; fin: string } {
  const j = jourDeLaColle(semaine, jour);
  return { debut: `${j} ${debut}:00`, fin: `${j} ${finDUneHeure(debut)}:00` };
}

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface CreneauSaisi {
  id: string | null;
  jour: number;
  debut: string;
  salle: string | null;
}

export interface CarteSaisie {
  ligneId: string | null;
  enseignantId: string;
  matiereId: string;
  creneaux: CreneauSaisi[];
}

/** Une carte lisible, ou rien. Pur. */
export function lireLaCarte(corps: Record<string, unknown>): CarteSaisie | null {
  const texte = (v: unknown, max = 100) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  const enseignantId = texte(corps.enseignantId);
  const matiereId = texte(corps.matiereId);
  if (!enseignantId || !matiereId || !Array.isArray(corps.creneaux) || corps.creneaux.length > 30) return null;
  const creneaux: CreneauSaisi[] = [];
  for (const brut of corps.creneaux) {
    const c = (brut ?? {}) as Record<string, unknown>;
    const jour = Number(c.jour);
    const debut = texte(c.debut, 5);
    if (!Number.isInteger(jour) || jour < 1 || jour > 7 || !debut || !HEURE.test(debut)) return null;
    creneaux.push({ id: texte(c.id), jour, debut, salle: texte(c.salle, 40) });
  }
  return { ligneId: texte(corps.ligneId), enseignantId, matiereId, creneaux };
}

// ------------------------------------------------------------- le niveau

/** Le colloscope des simulations d'un niveau, créé s'il manque et qu'on le demande. */
export async function colloscopeDuNiveau(b: Lecteur, annee: string, niveau: string, creerPar?: string): Promise<string | null> {
  const [k] = await b
    .select({ id: colloscopes.id })
    .from(colloscopes)
    .where(and(eq(colloscopes.annee, annee), eq(colloscopes.niveau, niveau), eq(colloscopes.nature, NATURE_DE_LA_SIMULATION)))
    .limit(1);
  if (k || !creerPar) return k?.id ?? null;
  const id = crypto.randomUUID();
  // Pas de rotation : une colonne, que la contrainte du colloscope exige (0055).
  await b.insert(colloscopes).values({ id, classeId: null, niveau, annee, colonnes: 1, importeLe: new Date(), importePar: creerPar, nature: NATURE_DE_LA_SIMULATION });
  return id;
}

/** Les niveaux de l'année, hors démonstration. */
export async function niveauxDeLAnnee(b: Lecteur, annee: string): Promise<string[]> {
  const l = await b
    .selectDistinct({ niveau: classes.niveau })
    .from(classes)
    .where(and(eq(classes.annee, annee)))
    .orderBy(asc(classes.niveau));
  return l.map((x) => x.niveau);
}

export interface EleveDuNiveau {
  id: string;
  nom: string;
  classe: string;
  classeId: string;
}

export async function elevesDuNiveau(b: Lecteur, annee: string, niveau: string): Promise<EleveDuNiveau[]> {
  const l = await b
    .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classe: classes.nom, classeId: classes.id })
    .from(inscriptions)
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(eq(inscriptions.annee, annee), eq(classes.niveau, niveau)))
    .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));
  return l.map((e) => ({ id: e.id, nom: `${e.prenom} ${e.nom}`, classe: e.classe, classeId: e.classeId }));
}

// ------------------------------------------------------------- les cartes

export interface Carte {
  ligneId: string;
  enseignantId: string;
  enseignant: string;
  matiereId: string;
  matiere: string;
  creneaux: Array<{ id: string; jour: number; debut: string; salle: string | null }>;
}

export async function lesCartes(b: Lecteur, colloscopeId: string): Promise<Carte[]> {
  const l = await b
    .select({
      ligneId: collesLignes.id,
      rang: collesLignes.rang,
      id: collesCreneaux.id,
      position: collesCreneaux.position,
      matiereId: collesCreneaux.matiereId,
      matiere: matieres.nomCourt,
      enseignantId: collesCreneaux.colleurId,
      nom: personnes.nom,
      prenom: personnes.prenom,
      jour: collesCreneaux.jour,
      debut: collesCreneaux.debut,
      salle: collesCreneaux.salle
    })
    .from(collesLignes)
    .innerJoin(collesCreneaux, eq(collesCreneaux.ligneId, collesLignes.id))
    .innerJoin(matieres, eq(matieres.id, collesCreneaux.matiereId))
    .leftJoin(personnes, eq(personnes.id, collesCreneaux.colleurId))
    .where(eq(collesLignes.colloscopeId, colloscopeId))
    .orderBy(asc(collesLignes.rang), asc(collesCreneaux.position));
  const cartes = new Map<string, Carte>();
  for (const x of l) {
    const c =
      cartes.get(x.ligneId) ??
      cartes
        .set(x.ligneId, { ligneId: x.ligneId, enseignantId: x.enseignantId ?? '', enseignant: x.nom ? `${x.prenom} ${x.nom}` : '—', matiereId: x.matiereId, matiere: x.matiere, creneaux: [] })
        .get(x.ligneId)!;
    if (x.jour && x.debut) c.creneaux.push({ id: x.id, jour: x.jour, debut: x.debut, salle: x.salle });
  }
  return [...cartes.values()].sort((a, b) => a.matiere.localeCompare(b.matiere, 'fr') || a.enseignant.localeCompare(b.enseignant, 'fr'));
}

/** Une séance porte du travail : une évaluation ou une planche, sa semaine, sur son créneau. */
const sansTravail = sql`NOT EXISTS (SELECT 1 FROM colles_evaluations e WHERE e.creneau_id = ${seances.creneauColleId} AND e.semaine = date_trunc('week', ${seances.debut})::date)
  AND NOT EXISTS (SELECT 1 FROM colles_planches p WHERE p.creneau_id = ${seances.creneauColleId} AND p.semaine = date_trunc('week', ${seances.debut})::date)`;

/**
 * Les séances d'un créneau qu'un changement de carte peut reprendre — les
 * déplacer, ou les retirer avec lui : celles qui n'ont **pas commencé**, et
 * celles de la semaine en cours dont l'heure est passée **sans qu'elles aient
 * eu lieu** (ni appel, ni évaluation, ni planche) — une séance du lundi suit
 * son créneau passé au vendredi (journal 0.33, 9 oct.). Une séance commencée
 * ou au travail ne bouge jamais.
 */
async function seancesAVenir(tx: Tx, creneauIds: string[], maintenant: string) {
  if (!creneauIds.length) return [];
  const lundi = `${lundiDe(maintenant.slice(0, 10))} 00:00:00`;
  return tx
    .select({ id: seances.id, creneauId: seances.creneauColleId, debut: seances.debut })
    .from(seances)
    .where(
      and(
        inArray(seances.creneauColleId, creneauIds),
        eq(seances.type, NATURE_DE_LA_SIMULATION),
        isNull(seances.appelLe),
        or(gte(seances.debut, maintenant), and(gte(seances.debut, lundi), sansTravail))
      )
    );
}

/**
 * **Les créneaux qui ont servi** : une séance commencée, une évaluation ou une
 * planche. Ils ne se retirent plus — l'évaluation en cours, le rapport, la
 * planche y renvoient (Sadik, 9 oct. : une carte retirée emportait la
 * simulation qu'on évaluait). On cesse de les programmer.
 */
async function creneauxServis(tx: Tx, creneauIds: string[], maintenant: string): Promise<Set<string>> {
  if (!creneauIds.length) return new Set();
  const [tenues, travail] = await Promise.all([
    tx
      .selectDistinct({ id: seances.creneauColleId })
      .from(seances)
      .where(and(inArray(seances.creneauColleId, creneauIds), eq(seances.type, NATURE_DE_LA_SIMULATION), lt(seances.debut, maintenant), or(sql`${seances.appelLe} IS NOT NULL`, sql`NOT (${sansTravail})`))),
    tx.execute(sql`SELECT creneau_id AS id FROM colles_evaluations WHERE creneau_id IN ${creneauIds} UNION SELECT creneau_id FROM colles_planches WHERE creneau_id IN ${creneauIds}`)
  ]);
  return new Set([...tenues.map((t) => t.id as string), ...(travail as unknown as Array<{ id: string }>).map((t) => t.id)]);
}

/**
 * **Écrire une carte** : la ligne du professeur et ses créneaux. Un créneau
 * gardé garde son identifiant (les séances, les planches y renvoient) ; s'il
 * change d'heure ou de salle, ses séances à venir le suivent ; un créneau
 * retiré emporte ses séances à venir et son programme — sauf s'il a servi :
 * il ne se retire plus (`creneau_servi`).
 */
export async function ecrireLaCarte(tx: Tx, colloscopeId: string, carte: CarteSaisie, maintenant: string): Promise<string> {
  let ligneId = carte.ligneId;
  if (ligneId) {
    const [l] = await tx.select({ id: collesLignes.id }).from(collesLignes).where(and(eq(collesLignes.id, ligneId), eq(collesLignes.colloscopeId, colloscopeId)));
    if (!l) throw new SimulationRefusee('carte_invalide');
  } else {
    const [{ rang }] = await tx
      .select({ rang: sql<number>`coalesce(max(${collesLignes.rang}), 0)::int` })
      .from(collesLignes)
      .where(eq(collesLignes.colloscopeId, colloscopeId));
    ligneId = crypto.randomUUID();
    await tx.insert(collesLignes).values({ id: ligneId, colloscopeId, rang: rang + 1 });
  }

  const avant = await tx.select({ id: collesCreneaux.id }).from(collesCreneaux).where(eq(collesCreneaux.ligneId, ligneId));
  const gardes = new Set(carte.creneaux.flatMap((c) => (c.id ? [c.id] : [])));
  const partis = avant.map((c) => c.id).filter((id) => !gardes.has(id));
  if ((await creneauxServis(tx, partis, maintenant)).size) throw new SimulationRefusee('creneau_servi');
  if (partis.length) {
    const aRetirer = await seancesAVenir(tx, partis, maintenant);
    if (aRetirer.length) await tx.delete(seances).where(inArray(seances.id, aRetirer.map((s) => s.id)));
    await tx.delete(collesCreneaux).where(inArray(collesCreneaux.id, partis));
  }
  // Les positions se renumérotent après les retraits : d'abord hors de portée, pour l'unicité.
  if (gardes.size) await tx.update(collesCreneaux).set({ position: sql`${collesCreneaux.position} + 1000` }).where(inArray(collesCreneaux.id, [...gardes]));

  for (const [i, c] of carte.creneaux.entries()) {
    const valeurs = { position: i + 1, matiereId: carte.matiereId, colleurId: carte.enseignantId, jour: c.jour, debut: c.debut, salle: c.salle };
    if (c.id && avant.some((x) => x.id === c.id)) {
      await tx.update(collesCreneaux).set(valeurs).where(eq(collesCreneaux.id, c.id));
      // Ses séances à venir suivent l'heure, la salle, le professeur.
      for (const s of await seancesAVenir(tx, [c.id], maintenant)) {
        const h = horaireDuCreneau(lundiDe(s.debut.slice(0, 10)), c.jour, c.debut);
        await tx.update(seances).set({ debut: h.debut, fin: h.fin, salle: c.salle, colleurId: carte.enseignantId, matiereId: carte.matiereId }).where(eq(seances.id, s.id));
      }
    } else {
      await tx.insert(collesCreneaux).values({ id: crypto.randomUUID(), ligneId, ...valeurs });
    }
  }
  return ligneId;
}

/** Retirer une carte : ses créneaux, leurs séances à venir, leur programme. */
export async function retirerLaCarte(tx: Tx, colloscopeId: string, ligneId: string, maintenant: string): Promise<boolean> {
  const [l] = await tx.select({ id: collesLignes.id }).from(collesLignes).where(and(eq(collesLignes.id, ligneId), eq(collesLignes.colloscopeId, colloscopeId)));
  if (!l) return false;
  const ids = (await tx.select({ id: collesCreneaux.id }).from(collesCreneaux).where(eq(collesCreneaux.ligneId, ligneId))).map((c) => c.id);
  if ((await creneauxServis(tx, ids, maintenant)).size) throw new SimulationRefusee('creneau_servi');
  const aRetirer = await seancesAVenir(tx, ids, maintenant);
  if (aRetirer.length) await tx.delete(seances).where(inArray(seances.id, aRetirer.map((s) => s.id)));
  await tx.delete(collesLignes).where(eq(collesLignes.id, ligneId));
  return true;
}

// ------------------------------------------------------------ le programme

export interface Affectation {
  creneauId: string;
  eleveId: string;
  /** L'appel de la séance est fait : elle ne change plus. */
  tenue: boolean;
  /** Son rapport est remis : la simulation a eu lieu (0.33.2). */
  remis: boolean;
}

export async function leProgramme(b: Lecteur, colloscopeId: string, semaine: string): Promise<Affectation[]> {
  const l = await b
    .select({ creneauId: simulationsSemaines.creneauId, eleveId: simulationsSemaines.eleveId })
    .from(simulationsSemaines)
    .innerJoin(collesCreneaux, eq(collesCreneaux.id, simulationsSemaines.creneauId))
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .where(and(eq(collesLignes.colloscopeId, colloscopeId), eq(simulationsSemaines.semaine, semaine)));
  const tenues = l.length
    ? await b
        .select({ creneauId: seances.creneauColleId })
        .from(seances)
        .where(
          and(
            inArray(seances.creneauColleId, l.map((x) => x.creneauId)),
            gte(seances.debut, `${semaine} 00:00:00`),
            lt(seances.debut, `${jourDecale(semaine, 7)} 00:00:00`),
            sql`${seances.appelLe} IS NOT NULL`
          )
        )
    : [];
  const remis = l.length
    ? await b
        .select({ creneauId: collesClotures.creneauId })
        .from(collesClotures)
        .where(and(inArray(collesClotures.creneauId, l.map((x) => x.creneauId)), eq(collesClotures.semaine, semaine)))
    : [];
  return l.map((x) => ({ ...x, tenue: tenues.some((t) => t.creneauId === x.creneauId), remis: remis.some((r) => r.creneauId === x.creneauId) }));
}

/**
 * **Les simulations d'un élève, en paire** (Sadik, 26 oct. 2026) : passées —
 * le rapport remis, l'évaluation du créneau close cette semaine-là — et à
 * venir — programmées, sans rapport encore. **Une absence ne compte ni d'un
 * côté ni de l'autre** : l'élève ne l'a pas passée, il est à reprogrammer.
 * Toute l'année compte : la direction programme plusieurs semaines d'avance.
 */
export interface Compte {
  passees: number;
  aVenir: number;
}

const remis = sql`exists (select 1 from colles_clotures k where k.creneau_id = ${simulationsSemaines.creneauId} and k.semaine = ${simulationsSemaines.semaine})`;
const absent = sql`exists (select 1 from presences p join seances se on se.id = p.seance_id
    where se.creneau_colle_id = ${simulationsSemaines.creneauId} and p.personne_id = ${simulationsSemaines.eleveId} and p.presence = 'absent'
      and se.debut >= ${simulationsSemaines.semaine}::timestamp and se.debut < ${simulationsSemaines.semaine}::timestamp + interval '7 days')`;
const passees = sql<number>`(count(*) filter (where ${remis} and not ${absent}))::int`;
const aVenir = sql<number>`(count(*) filter (where not ${remis} and not ${absent}))::int`;

/** Par élève du niveau, toutes semaines : de quoi répartir. */
export async function comptesParEleve(b: Lecteur, colloscopeId: string): Promise<Record<string, Compte>> {
  const l = await b
    .select({ eleveId: simulationsSemaines.eleveId, passees, aVenir })
    .from(simulationsSemaines)
    .innerJoin(collesCreneaux, eq(collesCreneaux.id, simulationsSemaines.creneauId))
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .where(eq(collesLignes.colloscopeId, colloscopeId))
    .groupBy(simulationsSemaines.eleveId);
  return Object.fromEntries(l.map((x) => [x.eleveId, { passees: x.passees, aVenir: x.aVenir }]));
}

/** Par élève et par matière, toutes semaines (0.33.2) : la vue *Par élève*. Élève → matière → compte. */
export async function comptesParMatiere(b: Lecteur, colloscopeId: string): Promise<Record<string, Record<string, Compte>>> {
  const l = await b
    .select({ eleveId: simulationsSemaines.eleveId, matiere: matieres.nomCourt, passees, aVenir })
    .from(simulationsSemaines)
    .innerJoin(collesCreneaux, eq(collesCreneaux.id, simulationsSemaines.creneauId))
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .innerJoin(matieres, eq(matieres.id, collesCreneaux.matiereId))
    .where(eq(collesLignes.colloscopeId, colloscopeId))
    .groupBy(simulationsSemaines.eleveId, matieres.nomCourt);
  const r: Record<string, Record<string, Compte>> = {};
  for (const x of l) if (x.passees || x.aVenir) (r[x.eleveId] ??= {})[x.matiere] = { passees: x.passees, aVenir: x.aVenir };
  return r;
}

/**
 * **Le groupe de simulation d'un élève** : une cohorte à lui seul, créée au
 * premier besoin, dans la série *Simulations <niveau>*. Le calendrier du
 * niveau tourne sur cette série (`colloscopes.serie_id`) : c'est par elle
 * que le professeur d'un créneau tient l'appel de ses simulations, comme un
 * colleur celui de ses colles (`cohortesAnimees`).
 */
async function groupeDeLEleve(tx: Tx, annee: string, niveau: string, eleve: EleveDuNiveau, par: string, colloscopeId: string): Promise<string> {
  const libelle = `Simulations ${niveau}`;
  let [serie] = await tx
    .select({ id: cohortesSeries.id })
    .from(cohortesSeries)
    .where(and(eq(cohortesSeries.annee, annee), eq(cohortesSeries.nature, NATURE_DE_LA_SIMULATION), eq(cohortesSeries.libelle, libelle)));
  if (!serie) {
    serie = { id: crypto.randomUUID() };
    await tx.insert(cohortesSeries).values({ id: serie.id, annee, nature: NATURE_DE_LA_SIMULATION, libelle, creePar: par, creeLe: new Date() });
  }
  await tx.update(colloscopes).set({ serieId: serie.id }).where(and(eq(colloscopes.id, colloscopeId), isNull(colloscopes.serieId)));
  const [membre] = await tx
    .select({ cohorteId: cohortesMembres.cohorteId })
    .from(cohortesMembres)
    .where(and(eq(cohortesMembres.serieId, serie.id), eq(cohortesMembres.personneId, eleve.id)));
  if (membre) return membre.cohorteId;
  const id = crypto.randomUUID();
  await tx.insert(cohortes).values({
    id,
    annee,
    serieId: serie.id,
    nom: eleve.nom,
    debutLe: `${annee.slice(0, 4)}-09-01`,
    finLe: `${annee.slice(5, 9)}-08-31`,
    origine: 'officielle',
    membresPar: 'liste',
    droitMembres: 'commenter',
    droitAnimateurs: 'editer',
    creePar: par,
    creeLe: new Date()
  });
  await tx.insert(cohortesClasses).values({ cohorteId: id, classeId: eleve.classeId });
  await tx.insert(cohortesMembres).values({ cohorteId: id, serieId: serie.id, personneId: eleve.id });
  return id;
}

/**
 * **Ce qu'une affectation rencontre** (0.03.3, lot 5) : une période spéciale
 * de la classe de l'élève, et chacune de ses séances dont l'heure croise
 * celle de la simulation — cours, colle, DS. Rien n'est refusé : la
 * direction décide semaine par semaine (§ 5, point 2) ; l'aperçu le dit.
 */
export interface Rencontre {
  /** Le libellé de la période, ou de la séance. */
  quoi: string;
  debut: string;
  fin: string;
}

async function rencontres(tx: Tx, eleve: EleveDuNiveau, h: { debut: string; fin: string }, sauf: string | null): Promise<Rencontre[]> {
  const jour = h.debut.slice(0, 10);
  // Ce qui interrompt, réglé par la direction (0.03.10) ; ses libellés, chargés avec.
  const interrompent = [...(await comportementsEnBase(tx)).interrompent];
  const [speciales, siennes] = await Promise.all([
    tx
      .select({ libelle: periodes.libelle, debut: periodes.debutLe, fin: periodes.finLe })
      .from(periodes)
      .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
      .where(
        and(
          eq(periodesClasses.classeId, eleve.classeId),
          inArray(periodes.type, interrompent),
          sql`${periodes.debutLe} <= ${jour}::date AND ${periodes.finLe} >= ${jour}::date`
        )
      ),
    tx
      .select({ id: seances.id, type: seances.type, matiere: matieres.nomCourt, debut: seances.debut, fin: seances.fin })
      .from(seances)
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .where(
        and(
          sql`${seances.debut} < ${h.fin}::timestamp AND ${seances.fin} > ${h.debut}::timestamp`,
          or(
            and(eq(seances.classeId, eleve.classeId), isNull(seances.cohorteId)),
            // Une colle ou une simulation : ses élèves sont sur la séance (0.22.23) ; un TP : son groupe.
            and(notInArray(seances.type, [...NATURES_DE_COLLOSCOPE]), inArray(seances.cohorteId, tx.select({ id: cohortesMembres.cohorteId }).from(cohortesMembres).where(eq(cohortesMembres.personneId, eleve.id)))),
            inArray(seances.id, seancesDeLEleve(tx, eleve.id))
          )
        )
      )
  ]);
  const nature = (t: string) => motDeLaNature(t);
  return [
    ...speciales.map((p) => ({ quoi: p.libelle, debut: p.debut, fin: p.fin })),
    ...siennes
      .filter((x) => x.id !== sauf)
      .map((x) => ({ quoi: x.matiere ? `${x.matiere} (${nature(x.type)})` : nature(x.type), debut: x.debut, fin: x.fin }))
  ];
}

/**
 * **Affecter un créneau, une semaine** — un élève, ou personne : la séance
 * se pose, change d'élève ou se retire avec. Une séance dont l'appel est
 * fait ne change plus.
 */
export async function affecter(
  tx: Tx,
  q: { annee: string; niveau: string; colloscopeId: string; creneauId: string; semaine: string; eleveId: string | null; par: string; apercu?: boolean }
): Promise<Rencontre[]> {
  const [c] = await tx
    .select({ id: collesCreneaux.id, matiereId: collesCreneaux.matiereId, colleurId: collesCreneaux.colleurId, jour: collesCreneaux.jour, debut: collesCreneaux.debut, salle: collesCreneaux.salle })
    .from(collesCreneaux)
    .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
    .where(and(eq(collesCreneaux.id, q.creneauId), eq(collesLignes.colloscopeId, q.colloscopeId)));
  if (!c) throw new SimulationRefusee('creneau_introuvable');
  if (!c.jour || !c.debut) throw new SimulationRefusee('creneau_incomplet');

  const [posee] = await tx
    .select({ id: seances.id, appelLe: seances.appelLe })
    .from(seances)
    .where(and(eq(seances.creneauColleId, c.id), gte(seances.debut, `${q.semaine} 00:00:00`), lt(seances.debut, `${jourDecale(q.semaine, 7)} 00:00:00`)))
    .limit(1);
  if (posee?.appelLe) throw new SimulationRefusee('seance_tenue');

  if (!q.eleveId) {
    if (q.apercu) return [];
    await tx.delete(simulationsSemaines).where(and(eq(simulationsSemaines.creneauId, c.id), eq(simulationsSemaines.semaine, q.semaine)));
    if (posee) await tx.delete(seances).where(eq(seances.id, posee.id));
    return [];
  }

  const eleve = (await elevesDuNiveau(tx, q.annee, q.niveau)).find((e) => e.id === q.eleveId);
  if (!eleve) throw new SimulationRefusee('eleve_hors_niveau');
  const h = horaireDuCreneau(q.semaine, c.jour, c.debut);
  if (q.apercu) return rencontres(tx, eleve, h, posee?.id ?? null);
  const cohorteId = await groupeDeLEleve(tx, q.annee, q.niveau, eleve, q.par, q.colloscopeId);

  await tx
    .insert(simulationsSemaines)
    .values({ creneauId: c.id, semaine: q.semaine, eleveId: eleve.id, decidePar: q.par, decideLe: new Date() })
    .onConflictDoUpdate({ target: [simulationsSemaines.creneauId, simulationsSemaines.semaine], set: { eleveId: eleve.id, decidePar: q.par, decideLe: new Date() } });

  const valeurs = { classeId: eleve.classeId, cohorteId, matiereId: c.matiereId, colleurId: c.colleurId, salle: c.salle, debut: h.debut, fin: h.fin };
  const seanceId = posee?.id ?? crypto.randomUUID();
  if (posee) await tx.update(seances).set(valeurs).where(eq(seances.id, posee.id));
  else await tx.insert(seances).values({ id: seanceId, type: NATURE_DE_LA_SIMULATION, annee: q.annee, creneauColleId: c.id, ...valeurs });
  // La séance porte son élève (0.22.23).
  await poserLesElevesDesSeances(tx, [seanceId]);
  return [];
}
