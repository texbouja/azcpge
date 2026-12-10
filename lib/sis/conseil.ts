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
  /** Le nom court (« Maths », « SI ») : les en-têtes de la grille et de son classeur (27 nov.). */
  matiereCourt?: string | null;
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

/** Un repère : la moyenne d'un groupe, sa plus faible et sa meilleure moyenne. */
export interface Repere {
  moyenne: number;
  min: number;
  max: number;
}

/** Ce que la vue du conseil lit de chaque bulletin vivant. */
export interface LigneDeVue {
  personneId: string;
  classeId: string;
  /** `reprise` (0.04.15) : la moyenne vient d'une autre matière — elle compte pour l'élève, pas dans le rang ni les repères de celle-ci. */
  matieres: Array<{ matiereId: string; moyenne: number | null; reprise?: string }>;
  moyenneGenerale: number | null;
}

/**
 * **Ce que la classe ajoute au niveau** (0.04.13) — le conseil couvre un
 * niveau ; rangs et repères de niveau sont ceux des bulletins. Ici, les
 * mêmes **dans la classe de chaque élève** : rang de classe par matière et
 * général, repères de classe par matière et général ; et les repères
 * généraux du niveau. Un élève sans moyenne (dispensé, rien de noté) n'a ni
 * rang ni place dans les repères. Pur.
 */
export function vueParClasse(lignes: LigneDeVue[]) {
  const arrondi = (n: number) => Math.round(n * 100) / 100;
  const repere = (valeurs: number[]): Repere | null =>
    valeurs.length ? { moyenne: arrondi(valeurs.reduce((s, v) => s + v, 0) / valeurs.length), min: Math.min(...valeurs), max: Math.max(...valeurs) } : null;

  const parClasse = new Map<string, LigneDeVue[]>();
  for (const l of lignes) parClasse.set(l.classeId, [...(parClasse.get(l.classeId) ?? []), l]);
  const matiereIds = [...new Set(lignes.flatMap((l) => l.matieres.map((m) => m.matiereId)))];
  const moyenneDe = (l: LigneDeVue, matiereId: string) => {
    const m = l.matieres.find((x) => x.matiereId === matiereId);
    return m && !m.reprise ? m.moyenne : null;
  };

  /** `personne\0matière` → rang dans la classe. */
  const rangsDeClasse = new Map<string, number>();
  /** personne → rang général dans la classe. */
  const rangsGenerauxDeClasse = new Map<string, number>();
  /** `classe\0matière` → repère ; `classe` → repère général. */
  const reperesDeClasse = new Map<string, Repere>();
  const reperesGenerauxDeClasse = new Map<string, Repere>();

  for (const [classeId, siens] of parClasse) {
    for (const matiereId of matiereIds) {
      const moyennes = siens.map((l) => ({ personneId: l.personneId, moyenne: moyenneDe(l, matiereId) }));
      for (const [personneId, rang] of rangsDuConseil(moyennes)) rangsDeClasse.set(`${personneId}\u0000${matiereId}`, rang);
      const r = repere(moyennes.flatMap((m) => (m.moyenne === null ? [] : [m.moyenne])));
      if (r) reperesDeClasse.set(`${classeId}\u0000${matiereId}`, r);
    }
    for (const [personneId, rang] of rangsDuConseil(siens.map((l) => ({ personneId: l.personneId, moyenne: l.moyenneGenerale })))) rangsGenerauxDeClasse.set(personneId, rang);
    const g = repere(siens.flatMap((l) => (l.moyenneGenerale === null ? [] : [l.moyenneGenerale])));
    if (g) reperesGenerauxDeClasse.set(classeId, g);
  }

  return {
    rangsDeClasse,
    rangsGenerauxDeClasse,
    reperesDeClasse,
    reperesGenerauxDeClasse,
    repereGeneralDuNiveau: repere(lignes.flatMap((l) => (l.moyenneGenerale === null ? [] : [l.moyenneGenerale])))
  };
}

/**
 * **Le tri de la grille** (27 nov. 2026) : `eleve:asc|desc` — l'ordre
 * alphabétique, nom puis prénom ; `<matière|generale>:asc|desc` — la moyenne.
 * Sans moyenne (dispensé, rien de noté), un élève va en bas dans les deux
 * sens. Vide : l'ordre servi, classe puis nom. `parClasse` garde les classes
 * groupées et trie dans chacune. Pur.
 */
export function trierLesBulletins<
  B extends { eleve: string; classe?: string; triAlphabetique?: string; moyenneGenerale: number | null; matieres: Array<{ matiereId: string; moyenne: number | null; dispense?: boolean }> }
>(bulletins: B[], tri: string, parClasse = false): B[] {
  const [cle, sens] = tri.split(':');
  const signe = sens === 'desc' ? -1 : 1;
  const moyenne = (b: B) => (cle === 'generale' ? b.moyenneGenerale : (b.matieres.find((m) => m.matiereId === cle && !m.dispense)?.moyenne ?? null));
  const comparer = (a: B, b: B): number => {
    if (!cle) return 0;
    if (cle === 'eleve') return signe * (a.triAlphabetique ?? a.eleve).localeCompare(b.triAlphabetique ?? b.eleve, 'fr', { sensitivity: 'base' });
    const x = moyenne(a);
    const y = moyenne(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return signe * (x - y);
  };
  if (!cle && !parClasse) return bulletins;
  // **Par classe** (27 nov. 2026) : les classes dans l'ordre servi, le tri dans chacune ; sans tri, l'ordre d'origine.
  const rangDeClasse = new Map<string, number>();
  for (const b of bulletins) if (!rangDeClasse.has(b.classe ?? '')) rangDeClasse.set(b.classe ?? '', rangDeClasse.size);
  return [...bulletins].sort((a, b) => (parClasse ? rangDeClasse.get(a.classe ?? '')! - rangDeClasse.get(b.classe ?? '')! : 0) || comparer(a, b));
}
