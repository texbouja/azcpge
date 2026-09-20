/**
 * **Le devoir — ce qui le fait naître, et ce qui ne peut plus le défaire.**
 *
 * Un devoir naît dans l'agenda et nulle part ailleurs (règle 6) : poser un
 * événement de nature `devoir` y fait naître, du même geste, son entrée. Les
 * classes ne sont donc écrites **qu'une fois**, dans `periodes_classes`, et
 * rien ne peut diverger.
 *
 * Ce sont ces classes, et elles seules, qui rendent un devoir commun
 * (règle 7) : quatre cochées font l'un, une seule fait l'autre, et c'est le
 * même objet. Rien ici ne distingue les deux cas — une application qui
 * porterait le DS commun en dur serait à défaire dans le premier centre qui ne
 * le pratique pas.
 *
 * **Ce module ne touche à rien.** Il dit ce que l'agenda a le droit de faire,
 * et les routes obéissent.
 */

/** Un trimestre, tel que l'agenda le pose : il encadre, il n'a pas lieu. */
export interface Trimestre {
  id: string;
  rang: number;
  /** `2026-09-01 00:00:00` — on n'en lit que le jour. */
  debut: string;
  fin: string;
}

/**
 * **Le trimestre ne se saisit pas, il se déduit** de la date du devoir
 * (règle 8). Le demander au formulaire ouvrirait la porte à un DS du
 * 10 décembre rangé dans le premier trimestre par distraction.
 *
 * Les trimestres couvrent l'année sans trou : `null` ne veut donc pas dire
 * « à choisir », mais **hors année scolaire** — un DS aux vacances d'été, qui
 * est une faute de saisie.
 */
export function trimestreDuJour(jour: string, trimestres: Trimestre[]): Trimestre | null {
  return trimestres.find((t) => jour >= t.debut.slice(0, 10) && jour <= t.fin.slice(0, 10)) ?? null;
}

/** L'état de l'agenda avant et après le geste qu'on examine. */
export interface Changement {
  natureAvant: string;
  /** La nature après — identique à `natureAvant` si le geste ne la touche pas. */
  natureApres: string;
  classesAvant: string[];
  classesApres: string[];
  /** Le jour du devoir, avant et après. */
  jourAvant: string;
  jourApres: string;
  /** Vrai quand le geste est une suppression pure. */
  supprime?: boolean;
}

export type CodeDeRefus =
  | 'classe_notee_retiree'
  | 'devoir_note_change_de_nature'
  | 'devoir_note_supprime';

export interface Refus {
  code: CodeDeRefus;
  /** La classe en cause, quand il y en a une. */
  classeId?: string;
  /** Combien de notes elle porte — un refus qui ne chiffre rien ne se discute pas. */
  notes?: number;
}

export interface Avertissement {
  /**
   * `echelle_deplacee` — une classe entre dans un devoir déjà noté.
   * L'harmonisation porte sur l'épreuve entière (règle 4), donc les notes
   * sur 20 de **tout le monde** bougent. Ce n'est pas un refus : c'est le
   * métier. Mais cela se dit avant.
   */
  code: 'echelle_deplacee';
  classes: string[];
}

export interface Verdict {
  ok: boolean;
  refus?: Refus;
  avertissements: Avertissement[];
  /**
   * Le devoir a-t-il changé de jour ? Le trimestre s'en déduit
   * (`trimestreDuJour`) : dire ici « il change de trimestre » demanderait de
   * connaître les trimestres, et ce module n'a pas à les porter pour ça.
   */
  deplace: boolean;
}

/**
 * **Ce qui est noté ne se déprogramme plus** (règle 10).
 *
 * Tant qu'aucune note n'existe, le devoir suit l'agenda sans réserve. Dès la
 * première, la règle s'inverse :
 *
 * | Dans l'agenda | Sans note | Avec notes |
 * | --- | --- | --- |
 * | déplacé | il suit | il suit |
 * | classe ajoutée | elle entre | elle entre, **et l'échelle bouge** |
 * | classe retirée | elle sort | **refus**, en disant combien de notes |
 * | change de nature | l'entrée disparaît | **refus** |
 * | supprimé | l'entrée disparaît | **refus** |
 *
 * **On refuse plutôt qu'on ne détache** : un devoir sans événement n'a plus de
 * date, donc plus de trimestre, donc plus de bulletin où aller. Et le cas ne
 * se présente que par erreur — on ne déprogramme pas un DS dont les copies
 * sont corrigées, puisqu'il a eu lieu.
 *
 * **Ce que la matrice ne tient pas encore.** Le plan ajoute, au déplacement
 * d'un devoir noté, « sauf s'il quitte un trimestre déjà clos ». La clôture
 * n'existe pas avant le lot 8. `deplace` est rendu pour que ce lot n'ait
 * qu'une condition à poser, et rien à retrouver.
 *
 * @param notesParClasse combien de notes chaque classe porte, aujourd'hui.
 */
export function examinerLeChangement(
  changement: Changement,
  notesParClasse: Record<string, number>
): Verdict {
  const { natureAvant, natureApres, classesAvant, classesApres, jourAvant, jourApres } = changement;

  const total = Object.values(notesParClasse).reduce((s, n) => s + n, 0);
  const estNote = total > 0;
  const avertissements: Avertissement[] = [];
  const deplace = jourAvant !== jourApres;

  const refuser = (refus: Refus): Verdict => ({ ok: false, refus, avertissements: [], deplace });

  // Ce qui n'était pas un devoir ne peut rien perdre : les quatre règles qui
  // suivent ne parlent que d'un devoir qui existe.
  if (natureAvant !== 'devoir') {
    return { ok: true, avertissements, deplace };
  }

  if (changement.supprime) {
    return estNote ? refuser({ code: 'devoir_note_supprime', notes: total }) : { ok: true, avertissements, deplace };
  }

  if (natureApres !== 'devoir') {
    return estNote
      ? refuser({ code: 'devoir_note_change_de_nature', notes: total })
      : { ok: true, avertissements, deplace };
  }

  // **Le refus nomme la première classe notée qu'on retire, et son compte.**
  // Dire « impossible » sans chiffrer laisse chercher laquelle.
  const retirees = classesAvant.filter((c) => !classesApres.includes(c));

  for (const classeId of retirees) {
    const notes = notesParClasse[classeId] ?? 0;
    if (notes > 0) return refuser({ code: 'classe_notee_retiree', classeId, notes });
  }

  const ajoutees = classesApres.filter((c) => !classesAvant.includes(c));

  if (ajoutees.length > 0 && estNote) {
    avertissements.push({ code: 'echelle_deplacee', classes: ajoutees });
  }

  return { ok: true, avertissements, deplace };
}
