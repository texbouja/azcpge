/**
 * **Ce qu'un conseil doit réunir pour se tenir** (chantier 0.04, lot 7).
 *
 * **Il se prépare, et il reste vivant** (règle 16). Deux exigences qui
 * paraissent s'opposer et ne s'opposent pas :
 *
 * - **préparé à l'avance** — les bulletins se chargent d'un coup, pour
 *   qu'avancer et revenir soient instantanés devant une équipe ;
 * - **réactif** — corriger une note met à jour **tous** les bulletins
 *   concernés, parce qu'elle déplace des rangs.
 *
 * Préparer un conseil, ce n'est donc pas figer ses chiffres : c'est réunir ce
 * qui lui manque et **tout charger en une fois**. Rien de ce qui se calcule ne
 * se stocke (règle 3), et c'est cela qui rend la réactivité gratuite.
 */
import { estDispense, lesDispenses, lesReprises } from '@/lib/sis/dispenses';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  affectations,
  appreciationsDeTrimestre,
  baremesLignes,
  classes,
  conseils,
  conseilsCoefficients,
  conseilsEleves,
  conseilsNotesGelees,
  inscriptions,
  matieres,
  periodes,
  periodesClasses,
  personnes,
  presences,
  seances
} from '@/db/schema';
import { reclamationsDuConseil, type ReclamationDeConseil } from '@/lib/sis/reclamations';
import type { Portee } from '@/lib/sis/portee';
import { liensDeLEcran, type TableauDesLiens } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille, trousDeLaGrille, tuplesDeLaGrille, type Trou } from '@/lib/sis/moyennes';
import { moyenneGenerale, rangsDuConseil, vueParClasse, type Poids } from '@/lib/sis/conseil';
import { moyenne, pourAfficher } from '@/lib/sis/calcul';
import { etatDeLAbsence } from '@/lib/sis/absences';
import { nomAffiche } from '@/lib/sis/noms';
import { jourDuCentre } from '@/lib/sis/horloge';

type Base = ReturnType<typeof baseSis>;
/** Un client de base, ou la transaction qui le contient — même interface pour écrire. */
type BaseOuTx = Base | Parameters<Parameters<Base['transaction']>[0]>[0];

/** Les six colonnes d'une matière, pour un élève (règle 11). */
export interface ColonneDeMatiere {
  matiereId: string;
  matiere: string;
  coefficient: number;
  /** La sienne. `null` : rien de noté — ce n'est pas zéro. */
  moyenne: number | null;
  /** Sa place, sur les **classes du conseil** (règle 15). */
  rang: number | null;
  /** Le repère : la moyenne du groupe dans cette matière. */
  moyenneDeClasse: number | null;
  minimale: number | null;
  maximale: number | null;
  /** Celle du professeur de la matière (règle 24). */
  appreciation: string;
  /** L'élève en est dispensé (0.04.12) : ni moyenne ni manque, et hors de sa moyenne générale. */
  dispense?: boolean;
  /**
   * **La matière dont sa dispense reprend la moyenne** (0.04.15) — son nom.
   * La moyenne est alors celle-là, elle compte dans sa moyenne générale, et
   * l'élève n'a ni rang ni place dans les repères de la matière.
   */
  reprise?: string;
}

export interface Bulletin {
  personneId: string;
  eleve: string;
  /** « NOM Prénom » : l'ordre alphabétique de la grille du conseil (0.04.13). */
  triAlphabetique?: string;
  classeId: string;
  classe: string;
  matieres: ColonneDeMatiere[];
  /** `null` quand une matière de l'en-tête manque — le refus les nomme. */
  moyenneGenerale: number | null;
  manquantes: string[];
  rangGeneral: number | null;
  absences: { justifiees: number; nonJustifiees: number };
  appreciation: string;
  decision: string | null;
  classeDestinationId: string | null;
}

/**
 * **Les classes du conseil — son périmètre** (règle 15). Depuis 0.04.13, celles
 * de son niveau pour l'année ; un conseil d'avant, né d'un événement, garde
 * les classes de l'événement.
 */
export async function classesDuConseil(base: Base, c: { periodeId: string | null; annee: string; niveau: string | null }) {
  if (c.niveau) {
    return base
      .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
      .from(classes)
      .where(and(eq(classes.annee, c.annee), eq(classes.niveau, c.niveau)))
      .orderBy(asc(classes.nom));
  }
  if (!c.periodeId) return [];
  return base
    .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
    .from(periodesClasses)
    .innerJoin(classes, eq(classes.id, periodesClasses.classeId))
    .where(eq(periodesClasses.periodeId, c.periodeId))
    .orderBy(asc(classes.nom));
}

/**
 * **Appliquer une grille de coefficients au conseil** (règle 12 ; 0.04.13) :
 * ses lignes se recopient dans l'en-tête, qu'elles remplacent en entier, et
 * le conseil retient laquelle. Rend le nombre de matières recopiées.
 */
export async function appliquerLaGrille(base: Base, conseilId: string, baremeId: string): Promise<number> {
  const lignes = await base
    .select({ matiereId: baremesLignes.matiereId, coefficient: baremesLignes.coefficient })
    .from(baremesLignes)
    .where(eq(baremesLignes.baremeId, baremeId));
  await base.transaction(async (tx) => {
    await tx.delete(conseilsCoefficients).where(eq(conseilsCoefficients.conseilId, conseilId));
    if (lignes.length) {
      await tx.insert(conseilsCoefficients).values(lignes.map((l) => ({ id: crypto.randomUUID(), conseilId, matiereId: l.matiereId, coefficient: l.coefficient })));
    }
    await tx.update(conseils).set({ baremeId }).where(eq(conseils.id, conseilId));
  });
  return lignes.length;
}

/** Le nom d'un conseil né de l'écran : « Conseil du T1 — MP ». Pur. */
export const libelleDuConseil = (trimestre: number, niveau: string) => `Conseil du T${trimestre} — ${niveau}`;

/**
 * **Un conseil, ce qui le nomme et ses classes** (0.04.13) : son événement s'il
 * en a un ; sinon son nom se dit de son trimestre et de son niveau, et son jour
 * est celui de sa clôture — c'est elle qui date le bulletin.
 */
export async function leConseilEnBase(base: Base, id: string, fuseau: string) {
  const [ligne] = await base
    .select({
      id: conseils.id,
      periodeId: conseils.periodeId,
      annee: conseils.annee,
      trimestre: conseils.trimestre,
      niveau: conseils.niveau,
      baremeId: conseils.baremeId,
      etat: conseils.etat,
      exception: conseils.exception,
      poidsAppele: conseils.poidsAppele,
      poidsAtteint: conseils.poidsAtteint,
      closLe: conseils.closLe,
      libelleDeLEvenement: periodes.libelle,
      jourDeLEvenement: periodes.debutLe
    })
    .from(conseils)
    .leftJoin(periodes, eq(periodes.id, conseils.periodeId))
    .where(eq(conseils.id, id))
    .limit(1);
  if (!ligne) return null;
  const { libelleDeLEvenement, jourDeLEvenement, ...c } = ligne;
  return {
    ...c,
    libelle: libelleDeLEvenement ?? libelleDuConseil(c.trimestre, c.niveau ?? '—'),
    jour: jourDeLEvenement ?? (c.closLe ? jourDuCentre(c.closLe, fuseau) : jourDuCentre(new Date(), fuseau)),
    classes: await classesDuConseil(base, c)
  };
}

/** La liste de l'en-tête, telle que le conseil l'a posée. */
export async function enTeteDuConseil(base: Base, conseilId: string): Promise<Poids[]> {
  return (
    await base
      .select({
        matiereId: conseilsCoefficients.matiereId,
        matiere: matieres.nom,
        matiereCourt: matieres.nomCourt,
        coefficient: conseilsCoefficients.coefficient
      })
      .from(conseilsCoefficients)
      .innerJoin(matieres, eq(matieres.id, conseilsCoefficients.matiereId))
      .where(eq(conseilsCoefficients.conseilId, conseilId))
      .orderBy(asc(matieres.nom))
  ).map((l) => ({ ...l, coefficient: Number(l.coefficient) }));
}

/**
 * **Les charges du conseil** : qui répond de quoi, et pour combien.
 *
 * **Le professeur du conseil est celui qui a couramment la charge de la
 * classe pour sa matière** (règle 17) — celui qui l'enseigne aujourd'hui, pas
 * celui qui l'enseignait en octobre. C'est lui qui est là, et c'est lui qui
 * répond ; un départ en cours d'année ne laisse donc aucune validation en
 * suspens.
 *
 * **Seules les matières de l'en-tête pèsent** : une voix pèse le coefficient
 * de sa matière tel qu'il y apparaît (règle 18).
 */
export async function chargesDuConseil(
  base: Base,
  { annee, classeIds, enTete }: { annee: string; classeIds: string[]; enTete: Poids[] }
) {
  if (classeIds.length === 0 || enTete.length === 0) return [];

  const poids = new Map(enTete.map((p) => [p.matiereId, p.coefficient]));

  const lignes = await base
    .select({
      personneId: affectations.personneId,
      qui: personnes.nom,
      prenom: personnes.prenom,
      classeId: affectations.classeId,
      classe: classes.nom,
      matiereId: affectations.matiereId,
      matiere: matieres.nom
    })
    .from(affectations)
    .innerJoin(personnes, eq(personnes.id, affectations.personneId))
    .innerJoin(classes, eq(classes.id, affectations.classeId))
    .leftJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.annee, annee), inArray(affectations.classeId, classeIds)));

  return lignes
    .filter((l) => l.matiereId && poids.has(l.matiereId))
    .map((l) => ({
      personneId: l.personneId,
      qui: nomAffiche(l.prenom, l.qui),
      classeId: l.classeId,
      classe: l.classe,
      matiereId: l.matiereId!,
      matiere: l.matiere ?? l.matiereId!,
      coefficient: poids.get(l.matiereId!)!
    }));
}

/**
 * **Tous les bulletins du conseil, d'un coup — sur les moyennes vivantes.**
 *
 * C'est la préparation de la règle 16 : une seule lecture pour toute la
 * sélection, de sorte qu'avancer d'un élève au suivant soit instantané devant
 * une équipe. Et rien n'est figé — le prochain appel recalcule tout.
 *
 * **C'est la vue de l'écran, jamais celle du document produit.** Une fois le
 * conseil clos, le bulletin lui-même se compose depuis `bulletinsGelesDuConseil`
 * — les tuples arrêtés à la clôture, pas ce calcul-ci, qui continue de bouger
 * (règle 16).
 */
export async function bulletinsDuConseil(
  base: Base,
  {
    conseilId,
    annee,
    trimestre,
    classeIds,
    enTete,
    portee,
    tableau,
    fuseau,
    delaiHeures,
    maintenant
  }: {
    conseilId: string;
    annee: string;
    trimestre: number;
    classeIds: string[];
    enTete: Poids[];
    portee: Portee;
    tableau: TableauDesLiens;
    fuseau: string;
    delaiHeures: number;
    maintenant: Date;
  }
): Promise<Bulletin[]> {
  /** Les grilles, d'où sortent les moyennes de matière du trimestre. */
  const grilles = await grillesDesMoyennes(base, { annee, portee, tableau, classeIds });

  /** (personne, matière) → moyenne du trimestre. */
  const siennes = new Map<string, number>();

  for (const g of grilles) {
    if (!classeIds.includes(g.classeId)) continue;

    const calculees = moyennesDeLaGrille(g, (d) => Number(d.coefficient), trimestre);

    for (const [personneId, m] of calculees) {
      if (m) siennes.set(`${personneId}\u0000${g.matiereId}`, m.valeur);
    }
  }

  return assemblerBulletins(base, { conseilId, annee, trimestre, classeIds, enTete, fuseau, delaiHeures, maintenant, siennes });
}

/**
 * **Tous les bulletins d'un conseil clos — sur les tuples gelés.**
 *
 * **C'est le document, pas la vue** (règle 20) : une fois le conseil clos,
 * plus rien ne se relit dans `notes` — seuls comptent les tuples que la
 * clôture a arrêtés (`conseils_notes_gelees`). La moyenne d'une matière reste
 * calculée, jamais stockée (règle 3) : elle se recompose ici, sur ces tuples,
 * exactement comme `moyenneGenerale` la recompose sur les moyennes de
 * matière — un seul et même calcul, deux sources.
 */
export async function bulletinsGelesDuConseil(
  base: Base,
  {
    conseilId,
    annee,
    trimestre,
    classeIds,
    enTete,
    fuseau,
    delaiHeures,
    maintenant
  }: {
    conseilId: string;
    annee: string;
    trimestre: number;
    classeIds: string[];
    enTete: Poids[];
    fuseau: string;
    delaiHeures: number;
    maintenant: Date;
  }
): Promise<Bulletin[]> {
  const gelees = await base
    .select({
      personneId: conseilsNotesGelees.personneId,
      matiereId: conseilsNotesGelees.matiereId,
      note: conseilsNotesGelees.note,
      coefficient: conseilsNotesGelees.coefficient
    })
    .from(conseilsNotesGelees)
    .where(eq(conseilsNotesGelees.conseilId, conseilId));

  const parPersonneMatiere = new Map<string, Array<{ note: number; coefficient: number }>>();

  for (const g of gelees) {
    const cle = `${g.personneId}\u0000${g.matiereId}`;
    const pesees = parPersonneMatiere.get(cle) ?? [];
    pesees.push({ note: Number(g.note), coefficient: Number(g.coefficient) });
    parPersonneMatiere.set(cle, pesees);
  }

  const siennes = new Map<string, number>();

  for (const [cle, pesees] of parPersonneMatiere) {
    const m = moyenne(pesees);
    if (m !== null) siennes.set(cle, pourAfficher(m));
  }

  return assemblerBulletins(base, { conseilId, annee, trimestre, classeIds, enTete, fuseau, delaiHeures, maintenant, siennes });
}

/**
 * **Le corps commun aux deux sources** — vivante ou gelée. Ce qui distingue
 * `bulletinsDuConseil` de `bulletinsGelesDuConseil`, c'est uniquement d'où
 * vient `siennes` (personne, matière → moyenne) ; tout le reste — repères,
 * rangs, appréciations, absences, décisions du conseil — se lit pareil.
 */
async function assemblerBulletins(
  base: Base,
  {
    conseilId,
    annee,
    trimestre,
    classeIds,
    enTete,
    fuseau,
    delaiHeures,
    maintenant,
    siennes
  }: {
    conseilId: string;
    annee: string;
    trimestre: number;
    classeIds: string[];
    enTete: Poids[];
    fuseau: string;
    delaiHeures: number;
    maintenant: Date;
    siennes: Map<string, number>;
  }
): Promise<Bulletin[]> {
  if (classeIds.length === 0) return [];

  const eleves = await base
    .select({
      personneId: personnes.id,
      nom: personnes.nom,
      prenom: personnes.prenom,
      classeId: inscriptions.classeId,
      classe: classes.nom
    })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .innerJoin(classes, eq(classes.id, inscriptions.classeId))
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, classeIds)))
    .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom));

  if (eleves.length === 0) return [];
  const dispenses = await lesDispenses(base, annee, eleves.map((e) => e.personneId));
  // Les reprises (0.04.15) se lisent sur les moyennes de la matière reprise ;
  // les repères et les rangs ci-dessous restent ceux des élèves qui ont composé.
  const { reprisesDeDispense } = await lireLaConfiguration(base);
  const reprisesDe = new Map(
    eleves.map((e) => [e.personneId, lesReprises(dispenses, e.personneId, reprisesDeDispense, (m) => siennes.get(`${e.personneId}\u0000${m}`))])
  );
  const reprises = [...new Set(Object.values(reprisesDeDispense))];
  const nomDe = new Map(
    reprises.length ? (await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).where(inArray(matieres.id, reprises))).map((m) => [m.id, m.nom]) : []
  );

  /**
   * **Le repère de chaque matière, sur les classes du conseil** — moyenne du
   * groupe, minimale, maximale. C'est le périmètre du conseil qui les borne,
   * comme pour le rang (règle 15).
   */
  const reperes = new Map<string, { moyenne: number; min: number; max: number }>();
  const rangsParMatiere = new Map<string, Map<string, number>>();

  for (const p of enTete) {
    const valeurs = eleves
      .map((e) => siennes.get(`${e.personneId}\u0000${p.matiereId}`))
      .filter((v): v is number => v !== undefined);

    if (valeurs.length > 0) {
      reperes.set(p.matiereId, {
        moyenne: pourAfficher(valeurs.reduce((s, v) => s + v, 0) / valeurs.length),
        min: Math.min(...valeurs),
        max: Math.max(...valeurs)
      });
    }

    rangsParMatiere.set(
      p.matiereId,
      rangsDuConseil(
        eleves.map((e) => ({
          personneId: e.personneId,
          moyenne: siennes.get(`${e.personneId}\u0000${p.matiereId}`) ?? null
        }))
      )
    );
  }

  /** Les appréciations de matière écrites par les professeurs (règle 24). */
  const commentaires = new Map(
    (
      await base
        .select({
          personneId: appreciationsDeTrimestre.personneId,
          matiereId: appreciationsDeTrimestre.matiereId,
          texte: appreciationsDeTrimestre.texte
        })
        .from(appreciationsDeTrimestre)
        .where(
          and(
            eq(appreciationsDeTrimestre.annee, annee),
            eq(appreciationsDeTrimestre.trimestre, trimestre),
            inArray(appreciationsDeTrimestre.classeId, classeIds)
          )
        )
    ).map((a) => [`${a.personneId}\u0000${a.matiereId}`, a.texte])
  );

  /**
   * **Les absences, justifiées et non justifiées distinguées** (règle 11).
   * Le troisième état — « non justifiée » — n'est écrit nulle part : c'est un
   * verdict rendu au passage du délai.
   */
  const lesAbsences = await base
    .select({ personneId: presences.personneId, etat: presences.etat, fin: seances.fin })
    .from(presences)
    .innerJoin(seances, eq(seances.id, presences.seanceId))
    .where(
      and(
        eq(presences.presence, 'absent'),
        eq(seances.annee, annee),
        inArray(seances.classeId, classeIds)
      )
    );

  const comptes = new Map<string, { justifiees: number; nonJustifiees: number }>();

  for (const a of lesAbsences) {
    const compte = comptes.get(a.personneId) ?? { justifiees: 0, nonJustifiees: 0 };
    const verdict = etatDeLAbsence({ etat: a.etat, finDeSeance: a.fin }, fuseau, delaiHeures, maintenant);

    if (verdict === 'justifiee') compte.justifiees += 1;
    else if (verdict === 'non_justifiee') compte.nonJustifiees += 1;

    comptes.set(a.personneId, compte);
  }

  /** Ce que le conseil a déjà écrit sur chacun. */
  const decides = new Map(
    (
      await base
        .select({
          personneId: conseilsEleves.personneId,
          appreciation: conseilsEleves.appreciation,
          decision: conseilsEleves.decision,
          classeDestinationId: conseilsEleves.classeDestinationId
        })
        .from(conseilsEleves)
        .where(eq(conseilsEleves.conseilId, conseilId))
    ).map((d) => [d.personneId, d])
  );

  const provisoires = eleves.map((e) => {
    const colonnes: ColonneDeMatiere[] = enTete.map((p) => {
      const repere = reperes.get(p.matiereId);

      const reprise = siennes.has(`${e.personneId}\u0000${p.matiereId}`) ? undefined : reprisesDe.get(e.personneId)?.get(p.matiereId);

      return {
        matiereId: p.matiereId,
        matiere: p.matiere,
        coefficient: p.coefficient,
        moyenne: siennes.get(`${e.personneId}\u0000${p.matiereId}`) ?? reprise?.moyenne ?? null,
        rang: rangsParMatiere.get(p.matiereId)?.get(e.personneId) ?? null,
        moyenneDeClasse: repere?.moyenne ?? null,
        minimale: repere ? pourAfficher(repere.min) : null,
        maximale: repere ? pourAfficher(repere.max) : null,
        appreciation: commentaires.get(`${e.personneId}\u0000${p.matiereId}`) ?? '',
        // Une moyenne de colles posée à un dispensé le fait compter (29 nov.) :
        // la dispense ne vaut que s'il n'a pas de moyenne.
        dispense: estDispense(dispenses, e.personneId, p.matiereId) && !siennes.has(`${e.personneId}\u0000${p.matiereId}`) && !reprise,
        ...(reprise ? { reprise: nomDe.get(reprise.de) ?? reprise.de } : {})
      };
    });

    const verdict = moyenneGenerale(
      enTete,
      colonnes.map((c) => ({ matiereId: c.matiereId, moyenne: c.moyenne })),
      new Set(colonnes.filter((c) => c.dispense).map((c) => c.matiereId))
    );

    const ecrit = decides.get(e.personneId);

    return {
      personneId: e.personneId,
      eleve: nomAffiche(e.prenom, e.nom),
      triAlphabetique: `${e.nom} ${e.prenom}`,
      classeId: e.classeId,
      classe: e.classe,
      matieres: colonnes,
      moyenneGenerale: verdict.ok ? pourAfficher(verdict.moyenne) : null,
      manquantes: verdict.ok ? [] : verdict.manquantes.map((m) => m.matiere),
      absences: comptes.get(e.personneId) ?? { justifiees: 0, nonJustifiees: 0 },
      appreciation: ecrit?.appreciation ?? '',
      decision: ecrit?.decision ?? null,
      classeDestinationId: ecrit?.classeDestinationId ?? null
    };
  });

  /** Le rang général, sur les classes du conseil et sur elles seules. */
  const places = rangsDuConseil(
    provisoires.map((b) => ({ personneId: b.personneId, moyenne: b.moyenneGenerale }))
  );

  return provisoires.map((b) => ({ ...b, rangGeneral: places.get(b.personneId) ?? null }));
}

/** Une case que le gel refuse : ni note ni absence (règle 30, portée au conseil). */
export type TrouDeConseil = Trou & { classeId: string; classe: string; matiereId: string; matiere: string };

/** Un élève sans aucune moyenne dans une matière de l'en-tête — la clôture refuse aussi ce cas-là (règle 14 et 30). */
export interface MatiereManquante {
  personneId: string;
  eleve: string;
  matiereId: string;
  matiere: string;
}

/**
 * **Ce qui empêcherait un conseil de se geler** — la portée de la règle 30 au
 * conseil, et non plus à une seule grille : « Le conseil applique la même
 * exigence un cran plus haut : il ne clôt pas sur une matière dont la
 * moyenne manque. »
 *
 * **La portée est toujours entière**, quel que soit qui déclenche la clôture
 * — souvent le dernier professeur à valider, dont la portée ne couvre que ses
 * propres classes. Un trou dans une matière qu'il ne regarde pas doit tout de
 * même bloquer.
 */
export async function problemesDeGel(
  base: BaseOuTx,
  { annee, trimestre, classeIds, enTete }: { annee: string; trimestre: number; classeIds: string[]; enTete: Poids[] }
): Promise<{ trous: TrouDeConseil[]; manquantes: MatiereManquante[]; reclamations: ReclamationDeConseil[] }> {
  const portee: Portee = { personneId: null, toutes: true, enseigne: false, classes: [], liens: [] };
  const tableau = await liensDeLEcran(base, 'notes');
  const grilles = await grillesDesMoyennes(base, { annee, portee, tableau, classeIds });

  const retenues = grilles.filter(
    (g) => classeIds.includes(g.classeId) && enTete.some((p) => p.matiereId === g.matiereId)
  );

  const trous: TrouDeConseil[] = [];
  const tousLesTuples: Array<{ personneId: string; matiereId: string }> = [];

  for (const g of retenues) {
    for (const t of trousDeLaGrille(g, trimestre)) {
      trous.push({ ...t, classeId: g.classeId, classe: g.classe, matiereId: g.matiereId, matiere: g.matiere });
    }

    for (const t of tuplesDeLaGrille(g, (d) => Number(d.coefficient), trimestre)) {
      tousLesTuples.push({ personneId: t.personneId, matiereId: g.matiereId });
    }
  }

  const presentes = new Set(tousLesTuples.map((t) => `${t.personneId}\u0000${t.matiereId}`));

  const eleves = await base
    .select({ personneId: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
    .from(inscriptions)
    .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
    .where(and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, classeIds)));

  const manquantes: MatiereManquante[] = [];
  // Une matière dont l'élève est dispensé ne lui manque pas (0.04.12).
  const dispenses = await lesDispenses(base, annee, eleves.map((e) => e.personneId));

  for (const e of eleves) {
    for (const p of enTete) {
      if (!presentes.has(`${e.personneId}\u0000${p.matiereId}`) && !estDispense(dispenses, e.personneId, p.matiereId)) {
        manquantes.push({ personneId: e.personneId, eleve: nomAffiche(e.prenom, e.nom), matiereId: p.matiereId, matiere: p.matiere });
      }
    }
  }

  // **Une réclamation se tranche avant le conseil** (0.23, Sadik, 30 sept.) :
  // ouverte sur un objet du trimestre, elle l'empêche de se tenir.
  const reclamations = await reclamationsDuConseil(base, { annee, trimestre, classeIds });

  return { trous, manquantes, reclamations };
}

export type ResultatDuGel =
  | { ok: true; poses: number }
  | { ok: false; trous: TrouDeConseil[]; manquantes: MatiereManquante[]; reclamations: ReclamationDeConseil[] };

/** Le conseil peut-il se tenir ? Ni trou, ni matière manquante, ni réclamation ouverte. */
export const estGelable = (p: { trous: unknown[]; manquantes: unknown[]; reclamations: unknown[] }) =>
  p.trous.length === 0 && p.manquantes.length === 0 && p.reclamations.length === 0;

/**
 * **Geler un conseil — arrêter les tuples qui pèsent dans ses moyennes.**
 *
 * Refait le contrôle de `problemesDeGel` avant d'écrire quoi que ce soit :
 * geler la moitié d'un conseil laisserait un bulletin arrêté pour certaines
 * matières et vivant pour d'autres, sans que rien ne le dise. Et **la note
 * gelée est déjà harmonisée** (règle 4) — c'est elle, et non la brute, qui
 * insulate un bulletin validé d'une correction faite après coup dans une
 * autre classe dont le conseil n'est pas clos.
 *
 * **Appelé à l'intérieur de la transaction qui clôt le conseil** : l'appelant
 * passe son propre client (`tx`), pour que l'écriture des tuples et le
 * passage à `clos` réussissent ou échouent ensemble.
 */
export async function gelerLeConseil(
  base: BaseOuTx,
  { conseilId, annee, trimestre, classeIds, enTete }: { conseilId: string; annee: string; trimestre: number; classeIds: string[]; enTete: Poids[] }
): Promise<ResultatDuGel> {
  const problemes = await problemesDeGel(base, { annee, trimestre, classeIds, enTete });

  if (!estGelable(problemes)) {
    return { ok: false, ...problemes };
  }

  const portee: Portee = { personneId: null, toutes: true, enseigne: false, classes: [], liens: [] };
  const tableau = await liensDeLEcran(base, 'notes');
  const grilles = await grillesDesMoyennes(base, { annee, portee, tableau, classeIds });

  const retenues = grilles.filter(
    (g) => classeIds.includes(g.classeId) && enTete.some((p) => p.matiereId === g.matiereId)
  );

  const lignes = retenues.flatMap((g) =>
    tuplesDeLaGrille(g, (d) => Number(d.coefficient), trimestre).map((t) => ({
      id: crypto.randomUUID(),
      conseilId,
      personneId: t.personneId,
      devoirId: t.devoirId,
      matiereId: g.matiereId,
      note: t.note.toFixed(2),
      coefficient: t.coefficient.toFixed(2)
    }))
  );

  if (lignes.length > 0) {
    await base.insert(conseilsNotesGelees).values(lignes);
  }

  return { ok: true, poses: lignes.length };
}

/**
 * **Dégeler un conseil — le rendre à son état d'avant la clôture** (règle 31,
 * portée au conseil).
 *
 * Sans cela, blocage garanti : un conseil clos puis corrigé — une note
 * reprise le temps d'une vérification — ne pourrait plus se refermer, faute
 * de pouvoir écraser des tuples qui datent d'avant la correction.
 *
 * Dégeler n'est pas corriger : ça vide les tuples et les validations,
 * c'est tout — un nouveau tour de vote recommence de zéro sur les chiffres
 * révisés.
 */
export async function degelerLeConseil(base: BaseOuTx, conseilId: string): Promise<void> {
  await base.delete(conseilsNotesGelees).where(eq(conseilsNotesGelees.conseilId, conseilId));
}

/**
 * **La vue vivante du conseil** (0.04.13) — l'en-tête, les bulletins du niveau
 * et ce que la classe y ajoute (rangs et repères de classe), le repère général
 * du niveau. Commune à l'écran et à son export.
 */
export async function vueVivanteDuConseil(
  base: Base,
  conseil: { id: string; annee: string; trimestre: number; classes: Array<{ id: string }> },
  q: { portee: Portee; tableau: TableauDesLiens; fuseau: string; delaiHeures: number; maintenant: Date },
  /** Un autre en-tête que celui du conseil : l'export y lit toutes les matières de ses grilles. */
  autreEnTete?: Poids[]
) {
  const enTete = autreEnTete ?? (await enTeteDuConseil(base, conseil.id));
  // **Qui entre au conseil en voit toutes les classes** (Sadik, 27 nov. 2026) : l'accès se
  // vérifie avant, par la portée sur les notes (une classe où il intervient, colles
  // comprises) ; la grille porte ensuite sur le niveau entier, comme le gel.
  const toutes: Portee = { personneId: null, toutes: true, enseigne: false, classes: [], liens: [] };
  const bulletins = await bulletinsDuConseil(base, {
    conseilId: conseil.id,
    annee: conseil.annee,
    trimestre: conseil.trimestre,
    classeIds: conseil.classes.map((c) => c.id),
    enTete,
    ...q,
    portee: toutes
  });
  const vue = vueParClasse(bulletins);
  return {
    enTete,
    repereGeneralDuNiveau: vue.repereGeneralDuNiveau,
    bulletins: bulletins.map((b) => ({
      ...b,
      matieres: b.matieres.map((m) => ({
        ...m,
        rangDeClasse: vue.rangsDeClasse.get(`${b.personneId}\u0000${m.matiereId}`) ?? null,
        repereDeClasse: vue.reperesDeClasse.get(`${b.classeId}\u0000${m.matiereId}`) ?? null
      })),
      rangGeneralDeClasse: vue.rangsGenerauxDeClasse.get(b.personneId) ?? null,
      repereGeneralDeClasse: vue.reperesGenerauxDeClasse.get(b.classeId) ?? null
    }))
  };
}
