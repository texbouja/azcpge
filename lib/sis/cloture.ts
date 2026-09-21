/**
 * **La clôture d'un conseil — un acte collectif, pas un clic**
 * (chantier 0.04, lot 8, règles 17 et 18).
 *
 * Un bulletin se décide **en conseil de classe**, pas par une décision
 * personnelle, quelle qu'elle soit. C'est une disposition légale, et c'est
 * elle qui commande la forme de cette étape — donc ce module.
 *
 * Pur : ce qui porte la valeur légale d'un document doit s'éprouver sans
 * base, ligne à ligne.
 */

/**
 * **Une charge du conseil** : une matière, dans une classe, tenue par
 * quelqu'un. C'est l'unité de poids.
 */
export interface Charge {
  personneId: string;
  classeId: string;
  matiereId: string;
  /** Le coefficient de la matière **tel qu'il apparaît dans l'en-tête du conseil**. */
  coefficient: number;
}

export interface Decompte {
  /** La somme des charges — le coefficient d'une matière compté **une fois par classe**. */
  poidsAppele: number;
  /** Ce que les validations professorales ont réuni. */
  poidsProfesseurs: number;
  /** Les cinquante points de la mesure d'exception, ou zéro. */
  poidsDirection: number;
  /** Le cumul sur lequel on tranche. */
  poidsAtteint: number;
  /** Le seuil exigé, en points du poids appelé. */
  seuil: number;
  /** En pourcentage du poids appelé — ce qui s'écrit au bulletin. */
  pourcentage: number;
  atteint: boolean;
  /** Ceux qui n'ont pas encore validé, avec ce qu'ils pèsent. */
  manquants: Array<{ personneId: string; poids: number }>;
}

/** Deux tiers du poids appelé : le seuil ordinaire. */
export const SEUIL_ORDINAIRE = 2 / 3;
/** Quatre-vingt-dix pour cent : le seuil sous mesure d'exception. */
export const SEUIL_EXCEPTION = 0.9;
/**
 * **Ce que la voix du superStaff apporte sous mesure d'exception.**
 *
 * La règle 18 l'écrit « cinquante points », et l'illustre « sur cent points de
 * coefficients ». Pris **absolument**, le nombre contredit la règle elle-même
 * dès que le conseil pèse moins d'une soixantaine de points : sur un poids
 * appelé de 3 — constaté en recette —, cinquante points franchissent seuls un
 * seuil de 2,7, alors que la règle garantit que la direction **ne peut rien
 * emporter seule**.
 *
 * Les deux invariants qu'elle énonce ne tiennent ensemble qu'en lisant la
 * part **proportionnellement** : seuil 90 %, direction 50 %, professeurs
 * 40 %. Sur cent points, les deux lectures coïncident — c'est ce qui rend
 * l'illustration trompeuse.
 *
 * **Interprétation, signalée comme telle** (journal du 21 sept. 2026). Elle
 * préserve les deux garanties à toute échelle ; la trancher autrement est une
 * constante à changer.
 */
export const PART_DIRECTION = 0.5;

/**
 * **Le décompte, et sur quoi il tranche.**
 *
 * **Le poids appartient à la matière, pas à la personne.** C'est ce qui rend
 * le reste évident : celui qui tient plusieurs charges dans le même conseil —
 * deux classes de la même matière, ou deux matières — vote **une fois, du
 * cumul de ce qu'il porte**. Il ne vote pas plusieurs fois ; c'est la matière
 * qui pèse, et il en porte plusieurs.
 *
 * Cela dit quelque chose de juste : celui qui porte le plus de poids dans la
 * décision d'un élève porte le même poids dans la décision de clore.
 *
 * **La mesure d'exception n'est pas un second barème.** Les poids des
 * professeurs ne bougent pas, et la somme des coefficients non plus. Ce qui
 * change : la voix du superStaff **ajoute cinquante points** au cumul, et le
 * seuil monte à quatre-vingt-dix.
 *
 * | | ordinaire | exception |
 * | --- | --- | --- |
 * | voix du superStaff | nulle — il préside | **la moitié du poids appelé** |
 * | seuil | 66 % | 90 % |
 * | ce qu'il faut de professeurs | 66 % du poids | 40 % du poids |
 *
 * Sur cent points de coefficients : la voie ordinaire demande soixante-six
 * points de validations professorales ; l'exception en demande quarante, la
 * direction apportant les cinquante autres. **Elle ne peut rien emporter
 * seule** — cinquante ne fait pas quatre-vingt-dix —, et c'est ce qui garde à
 * la clôture son caractère collectif.
 *
 * Voir `PART_DIRECTION` : la part est **proportionnelle**, faute de quoi la
 * garantie ci-dessus tombe sur un conseil qui pèse peu.
 */
export function decompter({
  charges,
  valide,
  exception,
  directionAValide
}: {
  charges: Charge[];
  /** Les fiches qui ont validé. */
  valide: Set<string>;
  exception: boolean;
  /** Le superStaff qui supervise a-t-il validé ? Nul hors mesure d'exception. */
  directionAValide: boolean;
}): Decompte {
  /** Le poids de chacun : la somme de ses charges — il vote une fois du cumul. */
  const parPersonne = new Map<string, number>();

  for (const c of charges) {
    parPersonne.set(c.personneId, (parPersonne.get(c.personneId) ?? 0) + c.coefficient);
  }

  const poidsAppele = [...parPersonne.values()].reduce((s, p) => s + p, 0);

  const poidsProfesseurs = [...parPersonne]
    .filter(([personneId]) => valide.has(personneId))
    .reduce((s, [, poids]) => s + poids, 0);

  const poidsDirection = exception && directionAValide ? poidsAppele * PART_DIRECTION : 0;
  const poidsAtteint = poidsProfesseurs + poidsDirection;

  const seuil = poidsAppele * (exception ? SEUIL_EXCEPTION : SEUIL_ORDINAIRE);

  return {
    poidsAppele,
    poidsProfesseurs,
    poidsDirection,
    poidsAtteint,
    seuil,
    /**
     * **Ce qui s'écrit au bulletin** (règle 18). Un bulletin clos à 71 % ne se
     * lit pas comme un bulletin clos à 100 %, et cela ne doit pas se deviner.
     */
    pourcentage: poidsAppele === 0 ? 0 : (poidsAtteint / poidsAppele) * 100,
    // Un conseil sans aucune charge ne se clôt pas : il n'y aurait personne
    // pour en répondre, et zéro sur zéro n'est pas une unanimité.
    atteint: poidsAppele > 0 && poidsAtteint >= seuil,
    manquants: [...parPersonne]
      .filter(([personneId]) => !valide.has(personneId))
      .map(([personneId, poids]) => ({ personneId, poids }))
      .sort((a, b) => b.poids - a.poids)
  };
}
