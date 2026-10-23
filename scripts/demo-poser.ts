/**
 * **Pose, ou repose, la démonstration** (chantier 0.16, lot 3).
 *
 *   npx tsx scripts/demo-poser.ts            # dit ce qu'il ferait
 *   npx tsx scripts/demo-poser.ts --poser    # efface la démonstration et la repose
 *   npx tsx scripts/demo-poser.ts --effacer  # efface la démonstration de la base, sans la reposer
 *   npx tsx scripts/demo-poser.ts --poser --base
 *                                    # la base seule : ni boîtes, ni dossiers, ni rôles
 *
 * Une classe fictive « DÉMO » (MP, deuxième année), ses élèves, ses
 * professeurs, son emploi du temps, ses colles évaluées, ses DS notés, son
 * cahier de textes et un programme de colle. Tout est marqué
 * `demonstration` : aucun écran réel ne le montre (migration 0095).
 *
 * Trois comptes y entrent, sans mot de passe — on y entre par *Voir comme*
 * (lot 4) : `demo.eleve@`, `demo.prof@` (mathématiques), `demo.colleur@`.
 * Leurs boîtes Stalwart se posent par l'admin de secours
 * (`STALWART_RECOVERY_ADMIN`), leur identité et leurs rôles dans le socle.
 *
 * **Idempotent** : les identifiants sont fixes et les notes tirées d'un
 * hasard à graine ; *reposer* rend la même démonstration, à la date du jour.
 * Les autres personnes fictives ont une adresse en `.invalid` : un avis qui
 * les vise ne part nulle part.
 */
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import {
  affectations,
  cahierEntrees,
  classes,
  cohortes,
  cohortesClasses,
  cohortesMembres,
  cohortesSeries,
  collesCreneaux,
  collesEvaluations,
  collesEvaluationsNotes,
  collesLignes,
  collesPlanches,
  collesPublications,
  collesProgrammes,
  collesProgrammesSemaine,
  collesRotation,
  colloscopes,
  simulationsSemaines,
  devoirs,
  grilleColles,
  inscriptions,
  lmsPublications,
  lmsPublicationsClasses,
  matieres,
  notes,
  periodes,
  periodesClasses,
  personnes,
  presences,
  reglesSeance,
  seances,
  tipeDemandes,
  tipeEncadrants,
  tipeSujets,
  trimestres
} from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';
import { DEMONSTRATION } from '@/lib/identite/voir-comme';

const POSER = process.argv.includes('--poser');
const EFFACER = process.argv.includes('--effacer');
/** La base seule : ce qui ne demande pas l'admin de secours (0.22.4). */
const BASE_SEULE = process.argv.includes('--base');
/** L'énoncé des planches de démonstration : du Markdown, une formule. */
const ENONCE_DE_DEMONSTRATION = 'Soit $f(x) = \\dfrac{x^2}{1 + x^2}$.\n\n1. Étudier les variations de $f$.\n2. Calculer $$\\int_0^1 f(x)\\,\\mathrm{d}x.$$';
const DOMAINE = 'mpstar.ma';
const CLASSE = 'demo-classe';

/** Les trois comptes : on y entre par *Voir comme*. */
export const COMPTES_DE_DEMONSTRATION = [
  { id: 'demo-eleve', adresse: DEMONSTRATION.eleve, prenom: 'Élève', nom: 'DÉMO', role: 'eleve', statut: 'eleve' },
  { id: 'demo-prof', adresse: DEMONSTRATION.prof, prenom: 'Professeur', nom: 'DÉMO', role: 'tutor', statut: 'enseignant' },
  { id: 'demo-colleur', adresse: DEMONSTRATION.colleur, prenom: 'Colleur', nom: 'DÉMO', role: 'tutor', statut: 'enseignant' }
] as const;

/** Le niveau du calendrier des simulations de la démonstration, et sa série (0.33). */
const NIVEAU_DES_SIMULATIONS = 'DÉMO';
const SERIE_DES_SIMULATIONS = 'demo-serie-simulation';
const PRENOMS = ['Yasmine', 'Omar', 'Salma', 'Ilyas', 'Rania', 'Anas', 'Hiba', 'Mehdi', 'Imane', 'Ayoub', 'Nour'];
const NOMS = ['ALAOUI', 'BENNANI', 'CHRAIBI', 'DRISSI', 'EL FASSI', 'FILALI', 'GUESSOUS', 'HAJJI', 'IDRISSI', 'JAZOULI', 'KETTANI'];

/** Un hasard à graine : la même démonstration à chaque pose. */
function hasard(graine: number) {
  let x = graine >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

type Base = ReturnType<typeof baseSis>;

/** Efface tout ce qui tient à la démonstration, dans l'ordre des clés. */
async function effacer(tx: Base) {
  const lesClasses = (await tx.select({ id: classes.id }).from(classes).where(eq(classes.demonstration, true))).map((c) => c.id);
  const lesPersonnes = (await tx.select({ id: personnes.id }).from(personnes).where(eq(personnes.demonstration, true))).map((p) => p.id);
  if (!lesClasses.length && !lesPersonnes.length) return;
  const sesSeances = lesClasses.length ? (await tx.select({ id: seances.id }).from(seances).where(inArray(seances.classeId, lesClasses))).map((s) => s.id) : [];
  // Le calendrier des simulations de la démonstration est d'un niveau à lui, « DÉMO » (0.33).
  const sesColloscopes = await tx
    .select({ id: colloscopes.id, serie: colloscopes.serieId })
    .from(colloscopes)
    .where(or(lesClasses.length ? inArray(colloscopes.classeId, lesClasses) : undefined, eq(colloscopes.niveau, NIVEAU_DES_SIMULATIONS)));
  const sesLignes = sesColloscopes.length ? (await tx.select({ id: collesLignes.id }).from(collesLignes).where(inArray(collesLignes.colloscopeId, sesColloscopes.map((c) => c.id)))).map((l) => l.id) : [];
  const sesCreneaux = sesLignes.length ? (await tx.select({ id: collesCreneaux.id }).from(collesCreneaux).where(inArray(collesCreneaux.ligneId, sesLignes))).map((c) => c.id) : [];
  const sesCohortes = lesClasses.length ? (await tx.select({ id: cohortesClasses.cohorteId }).from(cohortesClasses).where(inArray(cohortesClasses.classeId, lesClasses))).map((c) => c.id) : [];
  const sesSeries = [...new Set([...sesColloscopes.map((c) => c.serie).filter((s): s is string => !!s), ...(await tx.select({ id: cohortesSeries.id }).from(cohortesSeries).where(eq(cohortesSeries.id, SERIE_DES_SIMULATIONS))).map((s) => s.id)])];
  const sesPeriodes = lesClasses.length ? (await tx.select({ id: periodesClasses.periodeId }).from(periodesClasses).where(inArray(periodesClasses.classeId, lesClasses))).map((p) => p.id) : [];

  // **Ce que l'usage de la démonstration a produit** : publications, visites,
  // fils, appréciations, conseils, rectifications, clôtures, rappels. Le
  // professeur de démonstration publie pour de vrai ; ses fichiers restent
  // dans le Drive du compte `lms`, sans publication qui les montre.
  const tableau = (ids: string[]) => sql`ARRAY[${sql.join(ids.length ? ids.map((i) => sql`${i}`) : [sql`''`], sql`, `)}]::text[]`;
  const C = tableau(lesClasses), P = tableau(lesPersonnes), K = tableau(sesCreneaux), H = tableau((await tx.select({ id: cohortesClasses.cohorteId }).from(cohortesClasses).where(inArray(cohortesClasses.classeId, lesClasses.length ? lesClasses : ['']))).map((c) => c.id));
  const adresses = sql`ARRAY(SELECT email FROM personnes WHERE id = ANY(${P}))`;
  for (const requete of [
    sql`DELETE FROM lms_publications WHERE id IN (SELECT publication_id FROM lms_publications_classes WHERE classe_id = ANY(${C})) OR id IN (SELECT publication_id FROM lms_publications_cohortes WHERE cohorte_id = ANY(${H})) OR auteur = ANY(${adresses})`,
    sql`DELETE FROM lms_visites WHERE classe_id = ANY(${C}) OR adresse = ANY(${adresses})`,
    sql`DELETE FROM fils_messages WHERE fil_id IN (SELECT id FROM fils WHERE eleve_id = ANY(${P}))`,
    sql`DELETE FROM fils WHERE eleve_id = ANY(${P})`,
    sql`DELETE FROM rectifications WHERE demandee_par = ANY(${P}) OR note_id IN (SELECT id FROM notes WHERE personne_id = ANY(${P}))`,
    sql`DELETE FROM appreciations_de_trimestre WHERE classe_id = ANY(${C}) OR personne_id = ANY(${P})`,
    sql`DELETE FROM appreciations_de_devoir WHERE personne_id = ANY(${P})`,
    sql`DELETE FROM conseils_notes_gelees WHERE personne_id = ANY(${P})`,
    sql`DELETE FROM conseils_validations WHERE personne_id = ANY(${P})`,
    sql`DELETE FROM conseils_eleves WHERE personne_id = ANY(${P}) OR classe_destination_id = ANY(${C})`,
    sql`DELETE FROM bulletins_jetons WHERE personne_id = ANY(${P})`,
    sql`DELETE FROM attributs_valeurs WHERE personne_id = ANY(${P})`,
    sql`DELETE FROM cohortes_animateurs WHERE personne_id = ANY(${P}) OR cohorte_id = ANY(${H})`,
    sql`DELETE FROM periodes_cohortes WHERE cohorte_id = ANY(${H})`,
    sql`DELETE FROM colles_clotures WHERE creneau_id = ANY(${K})`,
    sql`DELETE FROM colles_publications WHERE creneau_id = ANY(${K})`,
    // Le dépôt de la séance (0.22.9) : les lignes ; un fichier du Drive se retire par la route.
    sql`DELETE FROM colles_depots WHERE creneau_id = ANY(${K})`,
    sql`DELETE FROM colles_programmes_rappels WHERE classe_id = ANY(${C})`,
    // Le TIPE (0.90) : les lignes ; une pièce du Drive se retire par la carte.
    sql`DELETE FROM tipe_pieces WHERE eleve_id = ANY(${P})`,
    sql`DELETE FROM tipe_demandes WHERE eleve_id = ANY(${P})`,
    sql`DELETE FROM tipe_sujets WHERE eleve_id = ANY(${P}) OR encadrant_id = ANY(${P})`,
    sql`DELETE FROM tipe_encadrants WHERE personne_id = ANY(${P})`
  ]) await tx.execute(requete);

  if (sesCreneaux.length) {
    const evals = (await tx.select({ id: collesEvaluations.id }).from(collesEvaluations).where(inArray(collesEvaluations.creneauId, sesCreneaux))).map((e) => e.id);
    if (evals.length) await tx.delete(collesEvaluationsNotes).where(inArray(collesEvaluationsNotes.evaluationId, evals));
    await tx.delete(collesEvaluations).where(inArray(collesEvaluations.creneauId, sesCreneaux));
    await tx.delete(collesPlanches).where(inArray(collesPlanches.creneauId, sesCreneaux));
    await tx.delete(collesProgrammes).where(inArray(collesProgrammes.creneauId, sesCreneaux));
  }
  if (lesClasses.length) await tx.delete(collesProgrammesSemaine).where(inArray(collesProgrammesSemaine.classeId, lesClasses));
  if (sesSeances.length) {
    await tx.delete(presences).where(inArray(presences.seanceId, sesSeances));
    await tx.delete(cahierEntrees).where(inArray(cahierEntrees.seanceId, sesSeances));
    await tx.delete(seances).where(inArray(seances.id, sesSeances));
  }
  if (lesClasses.length) await tx.delete(reglesSeance).where(inArray(reglesSeance.classeId, lesClasses));
  if (sesPeriodes.length) {
    const sesDevoirs = (await tx.select({ id: devoirs.id }).from(devoirs).where(inArray(devoirs.periodeId, sesPeriodes))).map((d) => d.id);
    if (sesDevoirs.length) {
      await tx.delete(notes).where(inArray(notes.devoirId, sesDevoirs));
      await tx.delete(devoirs).where(inArray(devoirs.id, sesDevoirs));
    }
    await tx.delete(periodesClasses).where(inArray(periodesClasses.periodeId, sesPeriodes));
    await tx.delete(periodes).where(inArray(periodes.id, sesPeriodes));
  }
  if (sesCreneaux.length) await tx.delete(collesCreneaux).where(inArray(collesCreneaux.id, sesCreneaux));
  if (sesLignes.length) {
    await tx.delete(collesRotation).where(inArray(collesRotation.ligneId, sesLignes));
    await tx.delete(collesLignes).where(inArray(collesLignes.id, sesLignes));
  }
  if (sesColloscopes.length) await tx.delete(colloscopes).where(inArray(colloscopes.id, sesColloscopes.map((c) => c.id)));
  if (sesCohortes.length) {
    await tx.delete(cohortesMembres).where(inArray(cohortesMembres.cohorteId, sesCohortes));
    await tx.delete(cohortesClasses).where(inArray(cohortesClasses.cohorteId, sesCohortes));
    await tx.delete(cohortes).where(inArray(cohortes.id, sesCohortes));
  }
  if (sesSeries.length) await tx.delete(cohortesSeries).where(inArray(cohortesSeries.id, sesSeries));
  if (lesPersonnes.length) {
    await tx.delete(notes).where(inArray(notes.personneId, lesPersonnes));
    await tx.delete(presences).where(inArray(presences.personneId, lesPersonnes));
  }
  const cle = or(lesClasses.length ? inArray(affectations.classeId, lesClasses) : undefined, lesPersonnes.length ? inArray(affectations.personneId, lesPersonnes) : undefined);
  if (cle) await tx.delete(affectations).where(cle);
  const cleI = or(lesClasses.length ? inArray(inscriptions.classeId, lesClasses) : undefined, lesPersonnes.length ? inArray(inscriptions.personneId, lesPersonnes) : undefined);
  if (cleI) await tx.delete(inscriptions).where(cleI);
  if (lesClasses.length) await tx.delete(classes).where(inArray(classes.id, lesClasses));
  // Les trois comptes gardent leur fiche : leur identité (socle) la retrouve par l'adresse.
  const fictives = lesPersonnes.filter((id) => !COMPTES_DE_DEMONSTRATION.some((c) => c.id === id));
  if (fictives.length) await tx.delete(personnes).where(inArray(personnes.id, fictives));
}

async function poserLaBase(base: Base, annee: string, aujourdhui: string) {
  const [t1] = await base.select().from(trimestres).where(and(eq(trimestres.annee, annee), eq(trimestres.rang, 1)));
  const debutAnnee = lundiDe(String(t1?.debut ?? `${annee.slice(0, 4)}-09-07`).slice(0, 10));
  const premierLundi = jourDecale(debutAnnee, 7);
  const finFenetre = jourDecale(lundiDe(aujourdhui), 7 * 6 + 5);
  const lesMatieres = new Map((await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres)).map((m) => [m.id, m.nom]));
  for (const m of ['mathematiques', 'physique', 'anglais']) if (!lesMatieres.has(m)) throw new Error(`matière absente : ${m}`);
  const r = hasard(2026);

  await base.transaction(async (t) => {
    const tx = t as unknown as Base;
    await effacer(tx);

    // La classe, les personnes.
    await tx.insert(classes).values({ id: CLASSE, nom: 'DÉMO', niveau: 'MP', anneeDeCycle: 2, annee, adresseGroupe: null, demonstration: true });
    for (const c of COMPTES_DE_DEMONSTRATION) {
      await tx
        .insert(personnes)
        .values({ id: c.id, email: c.adresse, prenom: c.prenom, nom: c.nom, statut: c.statut, etatInvitation: 'entree', demonstration: true })
        .onConflictDoUpdate({ target: personnes.id, set: { email: c.adresse, prenom: c.prenom, nom: c.nom, statut: c.statut, demonstration: true } });
    }
    const eleves = ['demo-eleve', ...PRENOMS.map((_, i) => `demo-eleve-${String(i + 2).padStart(2, '0')}`)];
    await tx.insert(personnes).values(
      PRENOMS.map((prenom, i) => ({ id: eleves[i + 1], email: `eleve${i + 2}@demo.invalid`, prenom, nom: NOMS[i], statut: 'eleve', etatInvitation: 'jamaisInvitee', demonstration: true }))
    );
    const profs = { mathematiques: 'demo-prof', physique: 'demo-prof-physique', anglais: 'demo-prof-anglais' } as const;
    await tx.insert(personnes).values([
      { id: profs.physique, email: 'physique@demo.invalid', prenom: 'Karim', nom: 'BERRADA', statut: 'enseignant', etatInvitation: 'jamaisInvitee', demonstration: true },
      { id: profs.anglais, email: 'anglais@demo.invalid', prenom: 'Leila', nom: 'TAZI', statut: 'enseignant', etatInvitation: 'jamaisInvitee', demonstration: true },
      { id: 'demo-colleur-physique', email: 'colleur.physique@demo.invalid', prenom: 'Hamid', nom: 'SQALLI', statut: 'enseignant', etatInvitation: 'jamaisInvitee', demonstration: true }
    ]);
    await tx.insert(inscriptions).values(eleves.map((personneId) => ({ id: `ins-${personneId}`, personneId, classeId: CLASSE, annee, anneeDeCycle: 2, statutEleve: '5/2' })));
    await tx.insert(affectations).values(
      Object.entries(profs).map(([matiereId, personneId]) => ({ id: `aff-${personneId}`, personneId, classeId: CLASSE, matiere: lesMatieres.get(matiereId)!, matiereId, annee, depuis: debutAnnee }))
    );

    // L'emploi du temps : quatre cours par semaine, de la rentrée à six semaines d'ici.
    const COURS = [
      { matiereId: 'mathematiques', jour: 0, de: '08:00', a: '10:00' },
      { matiereId: 'physique', jour: 1, de: '08:00', a: '10:00' },
      { matiereId: 'mathematiques', jour: 2, de: '10:00', a: '12:00' },
      { matiereId: 'anglais', jour: 3, de: '14:00', a: '16:00' }
    ];
    // Un cours de l'emploi du temps vient d'une règle hebdomadaire, comme au centre.
    const JOURS_RRULE = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    for (const [k, c] of COURS.entries()) {
      await tx.insert(reglesSeance).values({
        id: `demo-regle-${k}`, annee, classeId: CLASSE, type: 'cours', matiereId: c.matiereId, salle: 'Salle DÉMO',
        debutLe: jourDecale(premierLundi, c.jour), heureDebut: c.de, heureFin: c.a,
        rrule: `FREQ=WEEKLY;BYDAY=${JOURS_RRULE[c.jour]};UNTIL=${finFenetre.replace(/-/g, '')}`
      });
    }
    const lesCours: Array<{ id: string; matiereId: string; debut: string }> = [];
    for (let lundi = premierLundi, s = 0; lundi <= finFenetre; lundi = jourDecale(lundi, 7), s++) {
      for (const [k, c] of COURS.entries()) {
        const jour = jourDecale(lundi, c.jour);
        const id = `demo-cours-${s}-${k}`;
        const passe = jour < aujourdhui;
        await tx.insert(seances).values({
          id, type: 'cours', annee, classeId: CLASSE, matiereId: c.matiereId, salle: 'Salle DÉMO', regleId: `demo-regle-${k}`,
          debut: `${jour}T${c.de}:00`, fin: `${jour}T${c.a}:00`, detachee: false,
          appelLe: passe ? new Date(`${jour}T12:00:00Z`) : null, appelPar: passe ? profs[c.matiereId as keyof typeof profs] : null
        });
        lesCours.push({ id, matiereId: c.matiereId, debut: jour });
      }
    }
    // Une absence de temps en temps.
    for (const c of lesCours.filter((x) => x.debut < aujourdhui)) {
      if (r() < 0.12) await tx.insert(presences).values({ id: `abs-${c.id}`, seanceId: c.id, personneId: eleves[Math.floor(r() * eleves.length)], presence: 'absent', etat: 'constatee' });
    }

    // Le cahier de textes des mathématiques, pour les séances passées.
    const CHAPITRES = ['Séries entières', 'Rayon de convergence', 'Fonctions développables', 'Espaces préhilbertiens', 'Projection orthogonale', 'Endomorphismes symétriques', 'Réduction', 'Intégrales à paramètre'];
    let n = 0;
    for (const c of lesCours.filter((x) => x.matiereId === 'mathematiques' && x.debut < aujourdhui)) {
      const chapitre = CHAPITRES[Math.min(Math.floor(n / 2), CHAPITRES.length - 1)];
      await tx.insert(cahierEntrees).values({
        seanceId: c.id, mode: 'markdown', auteur: `demo.prof@${DOMAINE}`,
        notions: [{ texte: chapitre, genre: 'titre' }, { texte: n % 2 ? 'Exercices corrigés' : 'Cours' }],
        travail: n % 2 ? 'Terminer les exercices 3 à 6.' : 'Relire le cours ; exercice 1.', travailPour: jourDecale(c.debut, 2)
      });
      n++;
    }

    // Les colles : quatre groupes de trois, un colloscope à quatre colonnes.
    const serieId = 'demo-serie-colle';
    await tx.insert(cohortesSeries).values({ id: serieId, annee, nature: 'colle', libelle: 'Colles — DÉMO', creePar: 'demonstration', creeLe: new Date() });
    const groupes = [0, 1, 2, 3].map((g) => ({ id: `demo-g${g + 1}`, nom: `G${g + 1}`, membres: eleves.slice(g * 3, g * 3 + 3) }));
    for (const g of groupes) {
      await tx.insert(cohortes).values({
        id: g.id, annee, serieId, nom: g.nom, debutLe: `${annee.slice(0, 4)}-09-01`, finLe: `${annee.slice(5, 9)}-08-31`,
        origine: 'officielle', membresPar: 'liste', droitMembres: 'commenter', droitAnimateurs: 'editer', creePar: 'demonstration', creeLe: new Date()
      });
      await tx.insert(cohortesClasses).values({ cohorteId: g.id, classeId: CLASSE });
      await tx.insert(cohortesMembres).values(g.membres.map((personneId) => ({ cohorteId: g.id, serieId, personneId })));
    }
    await tx.insert(colloscopes).values({ id: 'demo-colloscope', classeId: CLASSE, annee, colonnes: 4, importeLe: new Date(), importePar: 'demonstration', integreLe: new Date(), publieLe: new Date(), publiePar: 'demonstration', serieId, nature: 'colle' });
    const CRENEAUX = [
      { matiereId: 'mathematiques', colleurId: 'demo-colleur', jour: 1, debut: '16:00' },
      { matiereId: 'mathematiques', colleurId: 'demo-prof', jour: 3, debut: '17:00' },
      { matiereId: 'physique', colleurId: 'demo-colleur-physique', jour: 2, debut: '16:00' },
      { matiereId: 'physique', colleurId: 'demo-colleur-physique', jour: 4, debut: '14:00' }
    ];
    for (const [l, c] of CRENEAUX.entries()) {
      await tx.insert(collesLignes).values({ id: `demo-ligne-${l}`, colloscopeId: 'demo-colloscope', rang: l + 1 });
      await tx.insert(collesCreneaux).values({ id: `demo-creneau-${l}`, ligneId: `demo-ligne-${l}`, position: 1, ...c, salle: `B${l + 1}` });
      for (let col = 1; col <= 4; col++) await tx.insert(collesRotation).values({ ligneId: `demo-ligne-${l}`, colonne: col, cohorteId: groupes[(l + col) % 4].id });
    }
    await tx.insert(periodes).values({ id: 'demo-periode-colles', annee, libelle: 'Colles — DÉMO', type: 'colloscope', debutLe: premierLundi, finLe: finFenetre, heureDebut: '00:00', heureFin: '23:59', etat: 'planifiee' });
    await tx.insert(periodesClasses).values({ periodeId: 'demo-periode-colles', classeId: CLASSE });

    const grille = await tx.select().from(grilleColles).where(and(eq(grilleColles.annee, annee), inArray(grilleColles.matiereId, ['mathematiques', 'physique'])));
    for (let lundi = premierLundi, s = 0; lundi <= finFenetre; lundi = jourDecale(lundi, 7), s++) {
      const col = (s % 4) + 1;
      for (const [l, c] of CRENEAUX.entries()) {
        const g = groupes[(l + col) % 4];
        const jour = jourDecale(lundi, c.jour - 1);
        const fin = `${String(Number(c.debut.slice(0, 2)) + 1).padStart(2, '0')}${c.debut.slice(2)}`;
        const id = `demo-colle-${s}-${l}`;
        const passee = jour < aujourdhui;
        await tx.insert(seances).values({
          id, type: 'colle', annee, classeId: CLASSE, matiereId: c.matiereId, salle: `B${l + 1}`, debut: `${jour}T${c.debut}:00`, fin: `${jour}T${fin}:00`,
          detachee: false, colleurId: c.colleurId, creneauColleId: `demo-creneau-${l}`, cohorteId: g.id,
          appelLe: passee ? new Date(`${jour}T18:00:00Z`) : null, appelPar: passee ? c.colleurId : null
        });
        if (!passee) continue;
        // Le rapport publié (0.22.2) : complet les semaines achevées, sans énoncé la semaine en cours.
        const achevee = jourDecale(lundi, 7) <= aujourdhui;
        await tx.insert(collesPublications).values({ creneauId: `demo-creneau-${l}`, semaine: lundi, publiePar: `demo.colleur@${DOMAINE}` });
        const rubriques = grille.filter((x) => x.matiereId === c.matiereId);
        for (const eleveId of g.membres) {
          if (r() < 0.08) {
            await tx.insert(presences).values({ id: `abs-${id}-${eleveId}`, seanceId: id, personneId: eleveId, presence: 'absent', etat: 'constatee' });
            continue;
          }
          const evalId = `demo-eval-${id}-${eleveId}`;
          await tx.insert(collesEvaluations).values({ id: evalId, creneauId: `demo-creneau-${l}`, semaine: lundi, eleveId, auteur: `demo.colleur@${DOMAINE}`, observations: r() < 0.3 ? 'Bonne aisance au tableau.' : null, rapportEnvoyeLe: achevee ? new Date(`${jourDecale(lundi, 5)}T13:00:00Z`) : null });
          await tx.insert(collesPlanches).values({ id: `demo-planche-${id}-${eleveId}`, creneauId: `demo-creneau-${l}`, semaine: lundi, eleveId, mode: 'markdown', source: ENONCE_DE_DEMONSTRATION, auteur: `demo.colleur@${DOMAINE}` });
          const niveau = 0.45 + 0.5 * r();
          if (rubriques.length) await tx.insert(collesEvaluationsNotes).values(rubriques.map((x) => ({ evaluationId: evalId, rubriqueId: x.id, note: String(Math.round(Number(x.maximum) * Math.min(1, niveau + 0.15 * (r() - 0.5)) * 2) / 2) })));
        }
      }
    }

    // **Les simulations de l'oral** (0.33) : un calendrier d'un niveau à lui,
    // « DÉMO », que les écrans réels ne listent pas ; deux cartes, un élève
    // par créneau et par semaine, l'élève de démonstration la semaine en
    // cours et la suivante. Chaque élève a son groupe à lui seul.
    await tx.insert(cohortesSeries).values({ id: SERIE_DES_SIMULATIONS, annee, nature: 'simulation', libelle: 'Simulations DÉMO', creePar: 'demonstration', creeLe: new Date() });
    const noms = new Map((await tx.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, eleves))).map((p) => [p.id, `${p.prenom} ${p.nom}`]));
    for (const eleveId of eleves) {
      const id = `demo-sim-${eleveId}`;
      await tx.insert(cohortes).values({
        id, annee, serieId: SERIE_DES_SIMULATIONS, nom: noms.get(eleveId) ?? eleveId, debutLe: `${annee.slice(0, 4)}-09-01`, finLe: `${annee.slice(5, 9)}-08-31`,
        origine: 'officielle', membresPar: 'liste', droitMembres: 'commenter', droitAnimateurs: 'editer', creePar: 'demonstration', creeLe: new Date()
      });
      await tx.insert(cohortesClasses).values({ cohorteId: id, classeId: CLASSE });
      await tx.insert(cohortesMembres).values({ cohorteId: id, serieId: SERIE_DES_SIMULATIONS, personneId: eleveId });
    }
    await tx.insert(colloscopes).values({ id: 'demo-colloscope-simulation', classeId: null, niveau: NIVEAU_DES_SIMULATIONS, annee, colonnes: 1, importeLe: new Date(), importePar: 'demonstration', nature: 'simulation', serieId: SERIE_DES_SIMULATIONS });
    const SIMULATIONS = [
      { matiereId: 'mathematiques', colleurId: 'demo-prof', jour: 3, debut: '15:00' },
      { matiereId: 'mathematiques', colleurId: 'demo-colleur', jour: 4, debut: '15:00' }
    ];
    for (const [l, c] of SIMULATIONS.entries()) {
      await tx.insert(collesLignes).values({ id: `demo-sim-ligne-${l}`, colloscopeId: 'demo-colloscope-simulation', rang: l + 1 });
      await tx.insert(collesCreneaux).values({ id: `demo-sim-creneau-${l}`, ligneId: `demo-sim-ligne-${l}`, position: 1, ...c, salle: 'Salle DÉMO' });
    }
    const grilleSim = await tx.select().from(grilleColles).where(and(eq(grilleColles.annee, annee), eq(grilleColles.matiereId, 'mathematiques')));
    const lundiCourant = lundiDe(aujourdhui);
    for (let lundi = premierLundi, s = 0; lundi <= jourDecale(lundiCourant, 7); lundi = jourDecale(lundi, 7), s++) {
      for (const [l, c] of SIMULATIONS.entries()) {
        // L'élève de démonstration passe chez le professeur la semaine en cours, chez le colleur la suivante.
        const eleveId = (lundi === lundiCourant && l === 0) || (lundi === jourDecale(lundiCourant, 7) && l === 1) ? 'demo-eleve' : eleves[1 + ((s * 2 + l) % (eleves.length - 1))];
        const jour = jourDecale(lundi, c.jour - 1);
        const id = `demo-simulation-${s}-${l}`;
        const passee = jour < aujourdhui;
        await tx.insert(simulationsSemaines).values({ creneauId: `demo-sim-creneau-${l}`, semaine: lundi, eleveId, decidePar: 'demonstration' });
        await tx.insert(seances).values({
          id, type: 'simulation', annee, classeId: CLASSE, matiereId: c.matiereId, salle: 'Salle DÉMO', debut: `${jour}T${c.debut}:00`, fin: `${jour}T16:00:00`,
          detachee: false, colleurId: c.colleurId, creneauColleId: `demo-sim-creneau-${l}`, cohorteId: `demo-sim-${eleveId}`,
          appelLe: passee ? new Date(`${jour}T17:00:00Z`) : null, appelPar: passee ? c.colleurId : null
        });
        if (!passee) continue;
        const achevee = jourDecale(lundi, 7) <= aujourdhui;
        const evalId = `demo-eval-${id}`;
        await tx.insert(collesEvaluations).values({ id: evalId, creneauId: `demo-sim-creneau-${l}`, semaine: lundi, eleveId, auteur: c.colleurId === 'demo-prof' ? `demo.prof@${DOMAINE}` : `demo.colleur@${DOMAINE}`, observations: 'Exposé clair ; gérer le temps de préparation.', rapportEnvoyeLe: achevee ? new Date(`${jourDecale(lundi, 5)}T13:00:00Z`) : null });
        await tx.insert(collesPlanches).values({ id: `demo-planche-${id}`, creneauId: `demo-sim-creneau-${l}`, semaine: lundi, eleveId, mode: 'markdown', source: ENONCE_DE_DEMONSTRATION, auteur: c.colleurId === 'demo-prof' ? `demo.prof@${DOMAINE}` : `demo.colleur@${DOMAINE}` });
        const niveau = 0.5 + 0.4 * r();
        if (grilleSim.length) await tx.insert(collesEvaluationsNotes).values(grilleSim.map((x) => ({ evaluationId: evalId, rubriqueId: x.id, note: String(Math.round(Number(x.maximum) * niveau * 2) / 2) })));
      }
    }

    // Les DS : deux en mathématiques, un en physique, notés.
    const DS = [
      { id: 'demo-ds-1', matiereId: 'mathematiques', libelle: 'DS 1 — Mathématiques', jour: jourDecale(premierLundi, 12) },
      { id: 'demo-ds-2', matiereId: 'physique', libelle: 'DS 1 — Physique', jour: jourDecale(premierLundi, 19) },
      { id: 'demo-ds-3', matiereId: 'mathematiques', libelle: 'DS 2 — Mathématiques', jour: jourDecale(premierLundi, 26) }
    ].filter((d) => d.jour < aujourdhui);
    for (const d of DS) {
      await tx.insert(periodes).values({ id: d.id, annee, libelle: d.libelle, type: 'devoir', debutLe: d.jour, finLe: d.jour, heureDebut: '08:00', heureFin: '12:00', etat: 'integree', matiereId: d.matiereId });
      await tx.insert(periodesClasses).values({ periodeId: d.id, classeId: CLASSE });
      // Rendue une semaine après l'épreuve, fourchette posée (0.04.4) : sans
      // quoi l'élève de démonstration ne lit aucune note.
      const rendue = jourDecale(d.jour, 7) < aujourdhui ? jourDecale(d.jour, 7) : aujourdhui;
      await tx.insert(devoirs).values({
        id: `${d.id}-devoir`, periodeId: d.id, bareme: '20', coefficient: '1', noteMin20: '5', noteMax20: '18',
        renduLe: new Date(`${rendue}T12:00:00Z`), renduPar: profs[d.matiereId as keyof typeof profs]
      });
      await tx.insert(notes).values(eleves.map((personneId) => ({ id: `${d.id}-${personneId}`, devoirId: `${d.id}-devoir`, personneId, valeur: String(Math.round((4 + 14 * r()) * 4) / 4), absent: false })));
    }

    // Le programme de colle de chaque semaine, de la rentrée à la semaine
    // prochaine (0.28) : *Cette semaine* le montre, la semaine prochaine se
    // prépare, les semaines passées restent dans l'historique.
    const PROGRAMMES = {
      mathematiques: { auteur: `demo.prof@${DOMAINE}`, titres: ['Révisions d’algèbre linéaire', 'Réduction des endomorphismes', 'Espaces vectoriels normés', 'Séries numériques', 'Suites et séries de fonctions', 'Séries entières', 'Espaces préhilbertiens', 'Intégrales à paramètre', 'Probabilités'], notions: ['Exemples du cours', 'Exercices types'] },
      physique: { auteur: 'physique@demo.invalid', titres: ['Mécanique du point', 'Électrocinétique', 'Thermodynamique', 'Optique ondulatoire', 'Électrostatique', 'Magnétostatique', 'Induction', 'Ondes', 'Mécanique des fluides'], notions: ['Questions de cours', 'Un exercice'] }
    } as const;
    const prochaine = jourDecale(lundiDe(aujourdhui), 7);
    for (let lundi = premierLundi, k = 0; lundi <= prochaine; lundi = jourDecale(lundi, 7), k++) {
      for (const [matiereId, p] of Object.entries(PROGRAMMES)) {
        await tx.insert(collesProgrammesSemaine).values({
          classeId: CLASSE, matiereId, semaine: lundi, auteur: p.auteur,
          notions: [{ texte: p.titres[k % p.titres.length], genre: 'titre' }, ...p.notions.map((texte) => ({ texte }))],
          mode: 'markdown', details: k % 2 ? 'Démonstrations du cours exigées.' : ''
        });
      }
    }

    // Les publications des professeurs (0.22.4) : du texte, sans pièce — une
    // pièce vivrait dans le Drive du compte `lms`, que la base seule ne pose
    // pas. Toutes visent la classe DÉMO ; aucune ne prévient par courrier,
    // aucune n'est programmée — le minuteur partagerait un dossier absent.
    const PUBLICATIONS: Array<{ auteur: string; matiereId: string; categorieId: string; titre: string; description: string; il_y_a: number }> = [
      { auteur: `demo.prof@${DOMAINE}`, matiereId: 'mathematiques', categorieId: 'cours', titre: 'Chapitre 1 — Algèbre linéaire', description: 'Le cours complet, avec les démonstrations vues en classe.', il_y_a: 25 },
      { auteur: `demo.prof@${DOMAINE}`, matiereId: 'mathematiques', categorieId: 'exercices', titre: 'TD 1 — Réduction', description: 'Exercices 1 à 12 ; les exercices 3, 7 et 11 seront corrigés en classe.', il_y_a: 18 },
      { auteur: `demo.prof@${DOMAINE}`, matiereId: 'mathematiques', categorieId: 'dl', titre: 'DL 2 — Endomorphismes nilpotents', description: 'À rendre au début de la séance du lundi.', il_y_a: 6 },
      { auteur: `demo.prof@${DOMAINE}`, matiereId: 'mathematiques', categorieId: 'ds', titre: 'DS 1 — Énoncé et corrigé', description: 'Le corrigé détaillé, et les remarques sur les copies.', il_y_a: 3 },
      { auteur: 'physique@demo.invalid', matiereId: 'physique', categorieId: 'cours', titre: 'Thermodynamique — premier principe', description: 'Le chapitre et les applications aux machines thermiques.', il_y_a: 20 },
      { auteur: 'physique@demo.invalid', matiereId: 'physique', categorieId: 'exercices', titre: 'TD — Électrocinétique', description: 'Régimes transitoires ; exercices 1 à 8.', il_y_a: 9 },
      { auteur: 'anglais@demo.invalid', matiereId: 'anglais', categorieId: 'synthese', titre: 'Synthesis — Climate and society', description: 'Four documents; write a 450-word synthesis.', il_y_a: 11 },
      { auteur: 'anglais@demo.invalid', matiereId: 'anglais', categorieId: 'cours', titre: 'Vocabulary — The press', description: 'The list to learn for the next test.', il_y_a: 2 }
    ];
    for (const [i, p] of PUBLICATIONS.entries()) {
      const id = `demo-publication-${i + 1}`;
      const jour = jourDecale(aujourdhui, -p.il_y_a);
      await tx.insert(lmsPublications).values({
        id, auteur: p.auteur, annee, matiereId: p.matiereId, categorieId: p.categorieId, titre: p.titre, description: p.description,
        espace: null, dossier: null, prevenir: false,
        publieeLe: new Date(`${jour}T09:00:00Z`),
        creeeLe: new Date(`${jour}T08:30:00Z`)
      });
      await tx.insert(lmsPublicationsClasses).values({ publicationId: id, classeId: CLASSE });
    }

    // **Le TIPE** (0.90) : la séance du vendredi, l'encadrement — le colleur
    // ajouté en Maths —, une demande de changement, une échéance de chaque sorte.
    await tx.insert(reglesSeance).values({
      id: 'demo-regle-tipe', annee, classeId: CLASSE, type: 'tipe', matiereId: null, salle: 'Salle DÉMO',
      debutLe: jourDecale(premierLundi, 4), heureDebut: '14:00', heureFin: '16:00',
      rrule: `FREQ=WEEKLY;BYDAY=FR;UNTIL=${finFenetre.replace(/-/g, '')}`
    });
    for (let lundi = premierLundi, s = 0; lundi <= finFenetre; lundi = jourDecale(lundi, 7), s++) {
      const jour = jourDecale(lundi, 4);
      await tx.insert(seances).values({
        id: `demo-tipe-${s}`, type: 'tipe', annee, classeId: CLASSE, matiereId: null, salle: 'Salle DÉMO', regleId: 'demo-regle-tipe',
        debut: `${jour}T14:00:00`, fin: `${jour}T16:00:00`, detachee: false
      });
    }
    await tx.insert(tipeEncadrants).values({ annee, personneId: 'demo-colleur', matiereId: 'mathematiques', ajoutePar: 'demonstration' });
    const encadres: Array<[string, string, string, string | null]> = [
      ['demo-eleve', 'demo-prof', 'mathematiques', 'Cycles limites d’un oscillateur de Van der Pol'],
      [eleves[1], 'demo-prof', 'mathematiques', 'Boucles de rétroaction et stabilité'],
      [eleves[2], 'demo-prof-physique', 'physique', 'Le cycle de l’eau dans une serre'],
      [eleves[3], 'demo-prof-physique', 'physique', null],
      [eleves[4], 'demo-colleur', 'mathematiques', 'Marches aléatoires sur un cycle']
    ];
    for (const [eleveId, encadrantId, matiereId, titre] of encadres) {
      await tx.insert(tipeSujets).values({ annee, eleveId, encadrantId, matiereId, titre, titreLe: titre ? new Date() : null, encadrePar: 'demonstration', encadreLe: new Date() });
    }
    await tx.insert(tipeDemandes).values({ id: 'demo-tipe-demande', annee, eleveId: eleves[1], matiereId: 'physique' });
    const fin = annee.slice(5, 9);
    for (const e of [
      { id: 'demo-tipe-centre', libelle: 'Étape 1 — titre et motivation', sorte: 'centre', debutLe: `${fin}-01-04`, finLe: `${fin}-01-10`, heureDebut: '08:00', heureFin: '18:00' },
      { id: 'demo-tipe-concours', libelle: 'Étape 1', sorte: 'concours', debutLe: `${fin}-01-15`, finLe: `${fin}-02-05`, heureDebut: '09:00', heureFin: '14:00' }
    ]) {
      await tx.insert(periodes).values({ ...e, annee, type: 'tipe', etat: 'planifiee' });
      await tx.insert(periodesClasses).values({ periodeId: e.id, classeId: CLASSE });
    }
  });
  return { premierLundi, finFenetre };
}

/** Les boîtes Stalwart des trois comptes, par l'admin de secours. */
async function poserLesBoites() {
  const ra = process.env.STALWART_RECOVERY_ADMIN ?? '';
  const url = process.env.STALWART_URL ?? `https://mail.${DOMAINE}`;
  if (!ra.includes(':')) throw new Error('STALWART_RECOVERY_ADMIN manque.');
  const autorisation = `Basic ${Buffer.from(ra).toString('base64')}`;
  const session = await (await fetch(`${url}/jmap/session`, { headers: { authorization: autorisation } })).json();
  const compte = session.primaryAccounts['urn:stalwart:jmap'];
  const jmap = async (appels: unknown[]) =>
    (await (await fetch(`${url}/jmap/`, { method: 'POST', headers: { authorization: autorisation, 'content-type': 'application/json' }, body: JSON.stringify({ using: ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'], methodCalls: appels }) })).json()).methodResponses;
  const [[, domaine]] = await jmap([['x:Domain/query', { accountId: compte, filter: { name: DOMAINE } }, 'd']]);
  for (const c of COMPTES_DE_DEMONSTRATION) {
    const nom = c.adresse.split('@')[0];
    const [[, q]] = await jmap([['x:Account/query', { accountId: compte, filter: { name: nom } }, 'q']]);
    // La description est le nom que montre le menu de l'avatar.
    const description = `${c.prenom} ${c.nom}`;
    if (q.ids.length) {
      await jmap([['x:Account/set', { accountId: compte, update: { [q.ids[0]]: { description } } }, 'u']]);
      console.log(`  boîte ${c.adresse} : déjà là`);
      continue;
    }
    const [[, cree]] = await jmap([['x:Account/set', { accountId: compte, create: { c: { '@type': 'User', name: nom, domainId: domaine.ids[0], description } } }, 'c']]);
    console.log(`  boîte ${c.adresse} : ${JSON.stringify(cree.created ?? cree.notCreated)}`);
  }
}

async function main() {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const aujourdhui = jourDuCentre(new Date(), fuseau);
  const annee = anneeScolaire(aujourdhui);
  console.log(`Démonstration ${annee}, au ${aujourdhui}.`);
  if (EFFACER) {
    await base.transaction(async (t) => effacer(t as unknown as Base));
    console.log('  base : la démonstration est effacée.');
    return;
  }
  if (!POSER) {
    console.log('Rien n’a été écrit. Relancer avec --poser.');
    return;
  }
  const { premierLundi, finFenetre } = await poserLaBase(base, annee, aujourdhui);
  console.log(`  base : classe DÉMO, ${PRENOMS.length + 1} élèves, séances du ${premierLundi} au ${finFenetre}.`);
  if (BASE_SEULE) return;
  await poserLesBoites();
  // Les dossiers LMS du professeur et du colleur : leurs pièces et leurs
  // planches y vivent. Ceux du centre ne sont pas touchés.
  {
    const ra = process.env.STALWART_RECOVERY_ADMIN ?? '';
    const creds = { serverUrl: process.env.STALWART_URL ?? `https://mail.${DOMAINE}`, authHeader: `Basic ${Buffer.from(ra).toString('base64')}`, username: ra.split(':')[0], hasSessionCookie: false, slot: 0, trusted: true };
    const { poserLesDossiersDe, trouverLeCompteLms } = await import('@/lib/lms/arborescence');
    const lmsId = await trouverLeCompteLms(creds, DOMAINE);
    if (!lmsId) throw new Error('Le compte lms est introuvable.');
    const crees = await poserLesDossiersDe(creds, base, lmsId, [DEMONSTRATION.prof, DEMONSTRATION.colleur]);
    console.log(`  dossiers LMS : ${crees.length ? crees.join(', ') : 'déjà là'}`);
  }
  const { poserLesRoles } = await import('@/lib/identite/roles');
  for (const c of COMPTES_DE_DEMONSTRATION) {
    await poserLesRoles(c.adresse, `${c.prenom} ${c.nom}`, [c.role]);
    console.log(`  identité ${c.adresse} : ${c.role}`);
  }
}

main().then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur);
    process.exit(1);
  }
);
