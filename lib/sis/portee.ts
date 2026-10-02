import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, classes, inscriptions, personnes } from '@/db/schema';
import {
  type Etendue,
  type NatureDeLien,
  type TableauDesLiens,
  etendueLaPlusLarge
} from '@/lib/sis/liens';

/** La base SIS, telle que `baseSis()` la rend. */
type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La portée d'une personne sur le temps du centre — quelles classes la
 * regardent.**
 *
 * Elle répond à une question que ni les rôles ni les écrans ne posent : le
 * RBAC dit *quel écran* s'ouvre, la portée dit *ce qu'on y voit*. Un
 * professeur et un élève ont tous deux `edt: lecture` et n'ont rien à y lire
 * de commun.
 *
 * **Trois portées, et elles se déduisent du métier :**
 *
 * - qui **tient le temps** — le staff, la direction, l'administration
 *   applicative — voit toutes les classes : c'est lui qui pose les grilles ;
 * - qui **enseigne** voit **tout l'emploi du temps de ses classes**, pas
 *   seulement ses propres heures. Un professeur qui ignore les cinq autres
 *   heures de sa classe ne peut ni proposer un rattrapage ni comprendre une
 *   fatigue du jeudi ;
 * - qui **étudie** voit sa classe.
 *
 * **La portée ne se demande jamais à l'écran.** Une route qui accepterait un
 * identifiant de classe sur parole laisserait n'importe quel élève lire
 * l'emploi du temps d'à côté avec une requête à la main.
 *
 * **Ce que la portée ne dit pas, c'est ce qu'un lien ouvre.** Elle établit qui
 * tient quelle classe, et par quel lien ; la table `rbac_liens` dit ce que ce
 * lien donne à voir, écran par écran (chantier 0.04, règle 21). Les deux se
 * lisent ensemble par `etendueSurLaClasse`.
 */
export interface Portee {
  /** La fiche de la personne, quand elle en a une. */
  personneId: string | null;
  /** Vrai pour qui tient le temps : toutes les classes le regardent. */
  toutes: boolean;
  /** Vrai s'il porte au moins une affectation — donc s'il enseigne. */
  enseigne: boolean;
  /** Les classes qu'elle regarde, dans l'ordre où le centre les nomme. */
  classes: Array<{ id: string; nom: string }>;
  /**
   * **Par quel lien elle tient chacune** — une même classe peut en donner
   * plusieurs, et c'est le plus large qui vaut.
   *
   * Sans ce détail, la portée ne saurait répondre qu'à la personne : un
   * professeur dont l'enfant étudie dans une classe voisine y gagnerait ce que
   * son enseignement lui donne ailleurs.
   */
  liens: Array<{
    classeId: string;
    nature: NatureDeLien;
    /**
     * Le jour de prise de charge, pour un lien d'enseignement — la frontière
     * que `enseigne_anterieur` fait sauter. `null` pour qui étudie : on ne
     * reprend pas une scolarité en cours d'année.
     */
    depuis: string | null;
  }>;
}

/**
 * La portée d'un compte, par son adresse.
 *
 * `tientLeTemps` vient du garde (`ecrit('edt')`, `ecrit('agenda')`) et non
 * d'une liste de rôles écrite ici : les rôles vivent en base, et les recopier
 * les ferait diverger au premier changement.
 */
export async function porteeDeLaPersonne(
  base: Base,
  adresse: string,
  tientLeTemps: boolean
): Promise<Portee> {
  const [fiche] = await base
    .select({ id: personnes.id })
    .from(personnes)
    .where(eq(personnes.email, adresse))
    .limit(1);

  if (tientLeTemps) {
    const toutes = await base
      .select({ id: classes.id, nom: classes.nom })
      .from(classes)
      // La classe de démonstration (0.16) n'est d'aucun écran réel.
      .where(eq(classes.demonstration, false))
      .orderBy(asc(classes.nom));

    // Qui tient le temps ne tient pas les classes par un lien mais par sa
    // charge : `rbac_liens` n'a rien à en dire, et n'est pas consultée.
    return { personneId: fiche?.id ?? null, toutes: true, enseigne: false, classes: toutes, liens: [] };
  }

  if (!fiche) {
    // Ni fiche ni pouvoir sur le temps : rien ne le regarde. Le dire ainsi
    // vaut mieux que de tout rendre par défaut.
    return { personneId: null, toutes: false, enseigne: false, classes: [], liens: [] };
  }

  const enseignees = await base
    .select({
      id: affectations.classeId,
      depuis: affectations.depuis,
      anterieures: affectations.notesAnterieures
    })
    .from(affectations)
    .where(eq(affectations.personneId, fiche.id));

  const suivies = await base
    .selectDistinct({ id: inscriptions.classeId })
    .from(inscriptions)
    .where(eq(inscriptions.personneId, fiche.id));

  const liens = liensDesCharges(enseignees, suivies.map((l) => l.id));

  const ids = [...new Set([...enseignees, ...suivies].map((l) => l.id))];

  const siennes = ids.length
    ? await base
        .select({ id: classes.id, nom: classes.nom })
        .from(classes)
        .where(inArray(classes.id, ids))
        .orderBy(asc(classes.nom))
    : [];

  return {
    personneId: fiche.id,
    toutes: false,
    enseigne: enseignees.length > 0,
    classes: siennes,
    liens
  };
}

/**
 * **Qui tient le temps du centre** : celui qui a le droit d'écrire les
 * grilles — le staff, la direction, l'administration applicative.
 *
 * Un seul critère pour les trois écrans du temps, et c'est délibéré. Prendre
 * l'écriture *de l'écran regardé* poserait un piège : un professeur **écrit
 * l'appel** (`appel: ecriture`) sans tenir le temps pour autant, et le
 * raccourci lui aurait ouvert les feuilles de toutes les classes.
 */
export function tientLeTemps(garde: { ecrit: (ecran: string) => boolean }): boolean {
  return garde.ecrit('edt');
}

/**
 * Une classe est-elle dans la portée ?
 *
 * **Hors portée, on refuse ; on ne vide pas.** Une grille vide ressemble à un
 * emploi du temps qui n'existe pas encore — et cache que la question n'était
 * pas permise.
 */
export function dansLaPortee(portee: Portee, classeId: string): boolean {
  return portee.toutes || portee.classes.some((c) => c.id === classeId);
}

/**
 * **Jusqu'où une personne voit dans une classe donnée, sur un écran donné.**
 *
 * C'est ici que les deux tableaux se rencontrent : la portée dit *par quel
 * lien*, `rbac_liens` dit *ce que ce lien ouvre*.
 *
 * - `'classe'` — toute la classe est visible ;
 * - `'soi'` — la personne seulement ;
 * - `null` — **rien**, et c'est un refus, pas un résultat vide.
 *
 * Qui tient le temps voit la classe entière sans qu'aucun lien l'y autorise :
 * sa charge n'est pas un lien, et c'est pour cela qu'elle n'est pas dans le
 * tableau.
 */
export function etendueSurLaClasse(
  tableau: TableauDesLiens,
  portee: Portee,
  classeId: string,
  ecran: string,
  action: string
): Etendue | null {
  if (portee.toutes) return 'classe';

  const natures = portee.liens.filter((l) => l.classeId === classeId).map((l) => l.nature);
  if (natures.length === 0) return null;

  return etendueLaPlusLarge(tableau, natures, ecran, action);
}

/** Une affectation, réduite à ce dont les liens ont besoin. */
export interface Charge {
  /** L'identifiant de la classe. */
  id: string;
  depuis: string;
  /** La clause de la règle 23, telle que la direction l'a posée. */
  anterieures: boolean;
}

/**
 * **Les liens que des charges et des inscriptions font naître.**
 *
 * La clause fait naître un **second lien**, elle n'en élargit pas un.
 * `enseigne_anterieur` est le même enseignement, quand la direction a voulu
 * qu'il porte aussi sur ce qui précède la prise de charge. En faire un lien à
 * part le rend lisible dans `rbac_liens` : on y voit d'un coup ce que la
 * clause ouvre, et **rien d'autre ne s'ouvre avec elle**.
 *
 * Un professeur qui enseigne deux matières dans la même classe y tient deux
 * affectations : c'est la **plus ancienne** prise de charge qui vaut, puisque
 * c'est de là qu'il a suivi la classe, et la clause de l'une suffit à
 * l'ouvrir.
 */
export function liensDesCharges(charges: Charge[], inscrites: string[]): Portee['liens'] {
  const parClasse = new Map<string, { depuis: string; anterieures: boolean }>();

  for (const c of charges) {
    const vu = parClasse.get(c.id);
    parClasse.set(c.id, {
      depuis: vu && vu.depuis < c.depuis ? vu.depuis : c.depuis,
      anterieures: (vu?.anterieures ?? false) || c.anterieures
    });
  }

  return [
    ...[...parClasse].flatMap(([classeId, { depuis, anterieures }]) => [
      { classeId, nature: 'enseigne' as const, depuis },
      ...(anterieures ? [{ classeId, nature: 'enseigne_anterieur' as const, depuis }] : [])
    ]),
    // On ne reprend pas une scolarité en cours d'année : une inscription n'a
    // pas de prise de charge, et rien à rouvrir derrière elle.
    ...[...new Set(inscrites)].map((id) => ({ classeId: id, nature: 'etudie' as const, depuis: null }))
  ];
}

/**
 * **Ce qu'une personne voit des notes d'une classe, à une date donnée.**
 *
 * C'est `etendueSurLaClasse` avec la frontière que la règle 23 réclame : qui
 * reprend une classe en cours d'année **ne voit pas d'office** ce qui précède
 * son arrivée.
 *
 * Sans elle, l'accès suivrait le transfert *rétroactivement* — un professeur
 * arrivé en janvier lirait les notes de septembre parce que la classe est
 * devenue la sienne. Ce serait donner sans qu'on le demande, exactement le
 * défaut que la règle 21 reproche à la déduction.
 *
 * `enseigne_anterieur` fait sauter la frontière, et c'est son seul effet : la
 * direction l'a voulu, au moment où elle a posé l'affectation.
 */
export function etendueSurLesNotes(
  tableau: TableauDesLiens,
  portee: Portee,
  classeId: string,
  /** Le jour du devoir, mural. */
  jour: string
): Etendue | null {
  if (portee.toutes) return 'classe';

  const natures = portee.liens
    .filter((l) => {
      if (l.classeId !== classeId) return false;
      // Un enseignement ne montre que ce qui suit sa prise de charge ; la
      // clause, elle, ne connaît pas de borne — c'est ce qu'elle ouvre.
      if (l.nature === 'enseigne') return !l.depuis || l.depuis <= jour;
      return true;
    })
    .map((l) => l.nature);

  if (natures.length === 0) return null;

  return etendueLaPlusLarge(tableau, natures, 'notes', 'consulter');
}
