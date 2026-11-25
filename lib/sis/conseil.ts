/**
 * **Le conseil — ce que sa liste d'en-tête juge** (chantier 0.04, lot 7).
 *
 * Pur, et c'est indispensable : la moyenne générale est le chiffre le plus
 * lourd du bulletin, et le bulletin est un **document officiel** (règle 11).
 * Ce qui le produit doit pouvoir s'éprouver sans base.
 */

/** Ce qu'une matière pèse dans ce conseil — la liste de l'en-tête (règle 12). */
export interface Poids {
  matiereId: string;
  matiere: string;
  coefficient: number;
}

/** Ce qu'un élève a obtenu dans une matière, ce trimestre. */
export interface MoyenneDeMatiere {
  matiereId: string;
  /** `null` : rien de noté — ce n'est pas zéro (règle 5). */
  moyenne: number | null;
}

export type Verdict =
  | { ok: true; moyenne: number; retenues: number }
  | { ok: false; refus: 'matieres_manquantes'; manquantes: Poids[] };

/**
 * **La moyenne générale d'un élève, sur la liste de l'en-tête.**
 *
 * **C'est la liste qui juge, et ses deux écarts ne se traitent pas pareil**
 * (règle 14) :
 *
 * - *une matière notée qui n'y figure pas* — elle **n'entre pas dans le
 *   calcul**, ni au numérateur ni au dénominateur. Elle en est absente parce
 *   que le conseil ne l'y a pas mise : c'est une décision, pas un oubli du
 *   logiciel ;
 * - *une matière qui y figure et que l'élève n'a pas notée* — **refus
 *   bruyant**. Il n'y a pas de moyenne à rendre : la calculer sans elle
 *   donnerait un chiffre comparable à rien, et compter zéro punirait sans
 *   borne.
 *
 * **Le second cas est celui qui coûte cher** : une matière de trop dans la
 * liste sort du calcul *tous* les élèves qui ne l'ont pas, et déclasse une
 * classe entière. D'où un refus qui **nomme les matières**, pour qu'il se
 * voie au lieu de se lire dans une case vide.
 *
 * **Une matière dont l'élève est dispensé** (0.04.12) sort de sa liste, à lui
 * seul : ni au numérateur ni au dénominateur, et ce n'est pas un manque.
 */
export function moyenneGenerale(tout: Poids[], siennes: MoyenneDeMatiere[], dispensees: ReadonlySet<string> = new Set()): Verdict {
  const enTete = tout.filter((p) => !dispensees.has(p.matiereId));
  const parMatiere = new Map(siennes.map((m) => [m.matiereId, m.moyenne]));

  const manquantes = enTete.filter((p) => {
    const sienne = parMatiere.get(p.matiereId);
    return sienne === undefined || sienne === null;
  });

  if (manquantes.length > 0) return { ok: false, refus: 'matieres_manquantes', manquantes };

  if (enTete.length === 0) {
    // Une liste vide ne juge rien. Rendre 0 ferait passer l'absence de
    // barème pour un résultat.
    return { ok: false, refus: 'matieres_manquantes', manquantes: [] };
  }

  const poids = enTete.reduce((s, p) => s + p.coefficient, 0);
  const somme = enTete.reduce((s, p) => s + p.coefficient * parMatiere.get(p.matiereId)!, 0);

  return { ok: true, moyenne: somme / poids, retenues: enTete.length };
}

/**
 * **La filière d'un niveau de classe** (règle 15).
 *
 * C'est elle qui dit quelles grilles s'offrent au chargement : celles de la
 * filière des classes visées, et rien d'autre. `MPSI` et `MP` sont les deux
 * années d'une même filière ; `ECS1` et `ECS2` de même.
 *
 * `null` pour un niveau qu'aucune des deux ne couvre — on ne devine pas, et
 * l'écran le dira plutôt que d'offrir des grilles au hasard.
 */
export function filiereDuNiveau(niveau: string): 'MP' | 'ECS' | null {
  const propre = niveau.trim().toUpperCase();

  if (propre.startsWith('MPSI') || propre.startsWith('MP')) return 'MP';
  if (propre.startsWith('ECS')) return 'ECS';

  return null;
}

/**
 * **La filière d'un conseil**, d'après les classes que son événement vise.
 *
 * `null` si elles n'en partagent pas une : un conseil qui mêlerait deux
 * filières n'aurait pas de grille à charger, et en proposer une serait
 * choisir à la place du centre.
 */
export function filiereDuConseil(niveaux: string[]): 'MP' | 'ECS' | null {
  const trouvees = new Set(niveaux.map(filiereDuNiveau));

  if (trouvees.size !== 1) return null;

  return [...trouvees][0];
}

/**
 * **Les rangs du bulletin**, sur les classes du conseil (règle 15).
 *
 * Un rang de DS dit une place dans une épreuve ; un rang de bulletin dit une
 * place dans le groupe que le conseil a défini. **Ce ne sont pas les mêmes
 * nombres et ils ne se recopient pas.**
 *
 * Ex æquo : même rang, et le suivant saute d'autant. Qui n'a pas de moyenne
 * n'a pas de rang — il ne figure pas dans le résultat.
 */
export function rangsDuConseil(moyennes: Array<{ personneId: string; moyenne: number | null }>) {
  const classees = moyennes
    .filter((m): m is { personneId: string; moyenne: number } => m.moyenne !== null)
    .sort((a, b) => b.moyenne - a.moyenne);

  const places = new Map<string, number>();
  let rang = 0;
  let precedente: number | null = null;

  classees.forEach((m, index) => {
    if (precedente === null || m.moyenne !== precedente) {
      rang = index + 1;
      precedente = m.moyenne;
    }
    places.set(m.personneId, rang);
  });

  return places;
}
