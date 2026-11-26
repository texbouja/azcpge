import { and, asc, desc, eq, gte, inArray, isNotNull, lt, or, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  collesEvaluations,
  conseils,
  devoirs,
  fils,
  filsMessages,
  inscriptions,
  matieres,
  periodes,
  periodesClasses,
  personnes,
  presences,
  seances,
  trimestres
} from '@/db/schema';
import { trimestreDuJour } from '@/lib/sis/devoir';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;
type BaseOuTx = Base | Parameters<Parameters<Base['transaction']>[0]>[0];

/**
 * **La réclamation d'un élève** (chantier 0.23, lot 3) — sur une absence ou
 * une note, bientôt une colle. Elle va à la scolarité, qui y répond et la
 * clôt ; elle ne décide rien (plan § 5) : changer une note passe par la
 * saisie ou la rectification, justifier une absence par *Absences*.
 *
 * **L'objet est ce qui dure.** Une présence et une note se réécrivent à
 * chaque appel et à chaque saisie — leurs lignes changent d'identifiant. La
 * réclamation vise donc la **séance** d'une absence et le **devoir** d'une
 * note ; l'élève est sur le fil. Une colle, elle, est son **évaluation**,
 * qui se met à jour sans changer d'identifiant (lot 4).
 */
export type NatureDeReclamation = 'absence' | 'note' | 'colle';
export const NATURES_DE_RECLAMATION: readonly NatureDeReclamation[] = ['absence', 'note', 'colle'];

export interface ObjetReclame {
  nature: NatureDeReclamation;
  objetId: string;
  eleveId: string;
  /** Le jour de l'objet, `AAAA-MM-JJ` — ce qui le range dans un trimestre. */
  jour: string;
  annee: string;
  /** Ce qu'on en montre : la matière, le devoir, le jour, l'heure. */
  libelle: string;
  /** L'écran où la décision se prend. */
  ecran: string;
}

const jj = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/**
 * **L'objet, s'il est bien à cet élève** — une absence à son nom, une note
 * de lui. Rien sinon : on ne réclame que le sien.
 */
export async function objetDeLEleve(base: BaseOuTx, nature: NatureDeReclamation, objetId: string, eleveId: string): Promise<ObjetReclame | null> {
  if (nature === 'colle') {
    // L'évaluation retrouve sa séance par le créneau et la semaine (0.22).
    const [l] = await base
      .select({ debut: seances.debut, annee: seances.annee, matiere: matieres.nom })
      .from(collesEvaluations)
      .innerJoin(
        seances,
        and(
          eq(seances.creneauColleId, collesEvaluations.creneauId),
          gte(seances.debut, sql`${collesEvaluations.semaine}::timestamp`),
          lt(seances.debut, sql`${collesEvaluations.semaine}::timestamp + interval '7 days'`)
        )
      )
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .where(and(eq(collesEvaluations.id, objetId), eq(collesEvaluations.eleveId, eleveId)))
      .limit(1);
    if (!l) return null;
    const jour = l.debut.slice(0, 10);
    return { nature, objetId, eleveId, jour, annee: l.annee, libelle: ['Colle', l.matiere, jj(jour)].filter(Boolean).join(' · '), ecran: '/sis/colles' };
  }
  if (nature === 'absence') {
    const [l] = await base
      .select({ debut: seances.debut, fin: seances.fin, annee: seances.annee, matiere: matieres.nom })
      .from(presences)
      .innerJoin(seances, eq(seances.id, presences.seanceId))
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .where(and(eq(presences.seanceId, objetId), eq(presences.personneId, eleveId), eq(presences.presence, 'absent')))
      .limit(1);
    if (!l) return null;
    const jour = l.debut.slice(0, 10);
    return {
      nature,
      objetId,
      eleveId,
      jour,
      annee: l.annee,
      // Nommée comme la colle : sur une carte, on voit ce qui est réclamé (Sadik, 25 nov.).
      libelle: ['Absence', l.matiere, `${jj(jour)} ${l.debut.slice(11, 16)}–${l.fin.slice(11, 16)}`].filter(Boolean).join(' · '),
      // L'écran s'ouvre sur l'élève : son détail, ses absences (0.03.4).
      ecran: `/sis/absences?eleve=${encodeURIComponent(eleveId)}`
    };
  }
  const [l] = await base
    .select({ libelle: periodes.libelle, jour: periodes.debutLe, annee: periodes.annee, matiere: matieres.nom })
    .from(devoirs)
    .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
    // Un devoir de **sa** classe : celles que la période du devoir vise.
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .innerJoin(
      inscriptions,
      and(eq(inscriptions.personneId, eleveId), eq(inscriptions.annee, periodes.annee), eq(inscriptions.classeId, periodesClasses.classeId))
    )
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    // Une note qu'il n'a pas lue ne se réclame pas : l'épreuve est rendue
    // (0.04.4), ou ses notes viennent des colles, lues à mesure.
    .where(and(eq(devoirs.id, objetId), or(isNotNull(devoirs.renduLe), eq(devoirs.source, 'colles'))))
    .limit(1);
  if (!l) return null;
  return {
    nature,
    objetId,
    eleveId,
    jour: l.jour,
    annee: l.annee,
    libelle: [l.matiere, l.libelle, jj(l.jour)].filter(Boolean).join(' · '),
    ecran: '/sis/saisie'
  };
}

/** Le conseil qui tranche un objet : celui de la classe de l'élève, au trimestre de l'objet. */
export interface ConseilDeLObjet {
  etat: string;
  /** Le premier jour du conseil, `AAAA-MM-JJ`. */
  jour: string;
}

/**
 * **La réclamation s'ouvre jusqu'au conseil** (Sadik, 30 sept.) : tant qu'il
 * n'est pas posé, ou que son jour n'est pas venu et qu'il délibère encore.
 * Le jour du conseil, elle est trop tard : elle devait être tranchée avant.
 */
export const reclamationOuverte = (conseil: ConseilDeLObjet | null, aujourdhui: string): boolean =>
  !conseil || (conseil.etat === 'delibere' && aujourdhui < conseil.jour);

/** Le jour d'un conseil sans événement : aucun — il ne ferme rien par sa date. */
export const SANS_JOUR = '9999-12-31';

async function bornesDe(base: BaseOuTx, annee: string) {
  return base
    .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
    .from(trimestres)
    .where(eq(trimestres.annee, annee))
    .orderBy(asc(trimestres.rang));
}

export async function conseilDeLObjet(base: BaseOuTx, objet: ObjetReclame): Promise<ConseilDeLObjet | null> {
  const trimestre = trimestreDuJour(objet.jour, await bornesDe(base, objet.annee));
  if (!trimestre) return null;
  // Le conseil du niveau de l'élève (0.04.13) : sans événement, il n'a pas de jour, et la réclamation
  // reste ouverte tant qu'il délibère.
  const [parNiveau] = await base
    .select({ etat: conseils.etat })
    .from(conseils)
    .innerJoin(classes, and(eq(classes.niveau, conseils.niveau), eq(classes.annee, conseils.annee)))
    .innerJoin(inscriptions, and(eq(inscriptions.classeId, classes.id), eq(inscriptions.annee, conseils.annee)))
    .where(and(eq(conseils.annee, objet.annee), eq(conseils.trimestre, trimestre.rang), eq(inscriptions.personneId, objet.eleveId)))
    .limit(1);
  if (parNiveau) return { etat: parNiveau.etat, jour: SANS_JOUR };
  const [l] = await base
    .select({ etat: conseils.etat, jour: periodes.debutLe })
    .from(conseils)
    .innerJoin(periodes, eq(periodes.id, conseils.periodeId))
    .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
    .innerJoin(inscriptions, and(eq(inscriptions.classeId, periodesClasses.classeId), eq(inscriptions.annee, conseils.annee)))
    .where(and(eq(conseils.annee, objet.annee), eq(conseils.trimestre, trimestre.rang), eq(inscriptions.personneId, objet.eleveId)))
    .limit(1);
  return l ?? null;
}

/** Une réclamation, telle qu'une liste la montre. */
export interface ReclamationListee {
  id: string;
  nature: NatureDeReclamation;
  objetId: string;
  eleveId: string;
  eleve: string;
  /** Son adresse : a-t-il écrit le dernier ? */
  eleveEmail: string;
  classe: string | null;
  etat: 'ouverte' | 'close';
  creeLe: Date;
  closeLe: Date | null;
  libelle: string;
  ecran: string;
  /** L'auteur du dernier message : l'élève attend-il une réponse ? */
  dernierAuteur: string | null;
}

/** Le libellé d'un cours, tel que celui d'une absence : la matière, le jour, les heures. */
export async function libelleDuCours(base: BaseOuTx, seanceId: string): Promise<string | null> {
  const [c] = await base
    .select({ debut: seances.debut, fin: seances.fin, matiere: matieres.nom })
    .from(seances)
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .where(eq(seances.id, seanceId))
    .limit(1);
  if (!c) return null;
  return ['Absence', c.matiere, `${jj(c.debut.slice(0, 10))} ${c.debut.slice(11, 16)}–${c.fin.slice(11, 16)}`].filter(Boolean).join(' · ');
}

/**
 * **Les réclamations** — d'un élève, ou de tous. Ouvertes d'abord, la plus
 * ancienne en tête (*À traiter*) ; closes ensuite, la plus récente en tête.
 */
export async function lesReclamations(base: BaseOuTx, { eleveId, annee }: { eleveId?: string; annee: string }): Promise<ReclamationListee[]> {
  const lignes = await base
    .select({
      id: fils.id,
      nature: fils.nature,
      objetId: fils.objetId,
      eleveId: fils.eleveId,
      etat: fils.etat,
      creeLe: fils.creeLe,
      closeLe: fils.closeLe,
      prenom: personnes.prenom,
      nom: personnes.nom,
      email: personnes.email,
      classe: classes.nom
    })
    .from(fils)
    .innerJoin(personnes, eq(personnes.id, fils.eleveId))
    .leftJoin(inscriptions, and(eq(inscriptions.personneId, fils.eleveId), eq(inscriptions.annee, annee)))
    .leftJoin(classes, eq(classes.id, inscriptions.classeId))
    // Les fils d'une colle (0.22.2) vont au colleur, jamais à la scolarité.
    .where(and(eq(fils.forme, 'reclamation'), inArray(fils.nature, [...NATURES_DE_RECLAMATION]), eleveId ? eq(fils.eleveId, eleveId) : undefined));
  const derniers = lignes.length
    ? await base
        .selectDistinctOn([filsMessages.filId], { filId: filsMessages.filId, auteur: filsMessages.auteur })
        .from(filsMessages)
        .where(inArray(filsMessages.filId, lignes.map((l) => l.id)))
        .orderBy(filsMessages.filId, desc(filsMessages.ecritLe))
    : [];
  const dernier = new Map(derniers.map((d) => [d.filId, d.auteur]));
  const sortie: ReclamationListee[] = [];
  for (const l of lignes) {
    const nature = l.nature as NatureDeReclamation;
    const objet = await objetDeLEleve(base, nature, l.objetId, l.eleveId as string);
    // Une absence levée n'a plus d'objet : le cours visé demeure, et se nomme (0.23.2).
    const leCours = !objet && nature === 'absence' ? await libelleDuCours(base, l.objetId) : null;
    sortie.push({
      id: l.id,
      nature,
      objetId: l.objetId,
      eleveId: l.eleveId as string,
      eleve: nomAffiche(l.prenom, l.nom),
      eleveEmail: l.email,
      classe: l.classe,
      etat: l.etat as 'ouverte' | 'close',
      creeLe: l.creeLe,
      closeLe: l.closeLe,
      // Un objet disparu (une absence levée à l'appel) garde sa réclamation.
      libelle: objet?.libelle ?? leCours ?? '—',
      ecran: objet?.ecran ?? (nature === 'absence' ? `/sis/absences?eleve=${encodeURIComponent(l.eleveId as string)}` : nature === 'colle' ? '/sis/colles' : '/sis/saisie'),
      dernierAuteur: dernier.get(l.id) ?? null
    });
  }
  return sortie.sort((a, b) =>
    a.etat !== b.etat
      ? a.etat === 'ouverte'
        ? -1
        : 1
      : a.etat === 'ouverte'
        ? a.creeLe.getTime() - b.creeLe.getTime()
        : (b.closeLe?.getTime() ?? 0) - (a.closeLe?.getTime() ?? 0)
  );
}

/** Une réclamation ouverte qui empêche un conseil de se tenir. */
export interface ReclamationDeConseil {
  id: string;
  personneId: string;
  eleve: string;
  libelle: string;
}

/**
 * **Les réclamations ouvertes d'un conseil** — de ses classes, sur un objet
 * de son trimestre. Le conseil ne se tient pas sur elles (plan § 5) : un
 * refus nommé, l'élève et l'objet, comme la note qui manque.
 */
export async function reclamationsDuConseil(
  base: BaseOuTx,
  { annee, trimestre, classeIds }: { annee: string; trimestre: number; classeIds: string[] }
): Promise<ReclamationDeConseil[]> {
  if (!classeIds.length) return [];
  const ouvertes = await base
    .select({ id: fils.id, nature: fils.nature, objetId: fils.objetId, eleveId: fils.eleveId, prenom: personnes.prenom, nom: personnes.nom })
    .from(fils)
    .innerJoin(personnes, eq(personnes.id, fils.eleveId))
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, fils.eleveId), eq(inscriptions.annee, annee)))
    .where(and(eq(fils.forme, 'reclamation'), inArray(fils.nature, [...NATURES_DE_RECLAMATION]), eq(fils.etat, 'ouverte'), inArray(inscriptions.classeId, classeIds)));
  if (!ouvertes.length) return [];
  const bornes = await bornesDe(base, annee);
  const sortie: ReclamationDeConseil[] = [];
  for (const r of ouvertes) {
    const objet = await objetDeLEleve(base, r.nature as NatureDeReclamation, r.objetId, r.eleveId as string);
    // Un objet disparu ne se range plus dans un trimestre : il bloque tout de
    // même — la scolarité le clôt, elle ne le laisse pas pendre.
    if (objet && objet.annee === annee && trimestreDuJour(objet.jour, bornes)?.rang !== trimestre) continue;
    sortie.push({ id: r.id, personneId: r.eleveId as string, eleve: nomAffiche(r.prenom, r.nom), libelle: objet?.libelle ?? '—' });
  }
  return sortie;
}

/** Les adresses de la scolarité, à qui vont les avis : aucun groupe ne la réunit (journal, 30 sept.). */
export async function adressesDeLaScolarite(base: BaseOuTx): Promise<string[]> {
  const lignes = await base.select({ email: personnes.email }).from(personnes).where(eq(personnes.statut, 'administration'));
  return [...new Set(lignes.map((l) => l.email))];
}
