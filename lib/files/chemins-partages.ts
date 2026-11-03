/**
 * **Le chemin de ce qu'on me partage** (chantier 0.20.8) — dans le Drive du
 * centre, chaque publication, chaque *Colles*, chaque TIPE se partage seul :
 * un nœud dont le dossier parent ne m'est pas partagé arrive à la racine de
 * *Partagés avec moi*, et onze *Colles* s'y alignent sans dire de qui.
 *
 * Le socle rend donc à *Files* les **noms des dossiers qui y mènent**
 * (`professeurs › boujaida_sadik › Maths › Cours`), et *Files* les montre en
 * dossiers qu'on traverse sans rien pouvoir y faire. **Aucun partage ne
 * change** : donner la lecture de ces dossiers l'aurait donnée aussi à ce
 * qu'un professeur y dépose ensuite (journal, 3 nov.).
 *
 * Les portes d'entrée (`entrees/<groupe>`, 0.21) sont tues : vides, elles ne
 * servent qu'au fonctionnement des groupes.
 */

export interface NoeudDuChemin {
  id: string;
  name: string;
  parentId: string | null;
}

export interface Chemins {
  /** Les dossiers qui mènent aux nœuds demandés, chacun une fois. */
  ancetres: NoeudDuChemin[];
  /** Les nœuds demandés qui ne se montrent pas. */
  masques: string[];
}

/**
 * Les ancêtres des nœuds lisibles, dans l'arbre entier du compte. Un nœud
 * masqué n'apporte pas son chemin ; un cycle s'arrête au premier nœud revu.
 */
export function cheminsDe(tous: NoeudDuChemin[], lisibles: NoeudDuChemin[], portes: Set<string>): Chemins {
  const parId = new Map(tous.map((n) => [n.id, n]));
  const lus = new Set(lisibles.map((n) => n.id));
  const masques = lisibles.filter((n) => portes.has(n.id)).map((n) => n.id);
  const ancetres = new Map<string, NoeudDuChemin>();
  for (const n of lisibles) {
    if (portes.has(n.id)) continue;
    const vus = new Set([n.id]);
    let parent = n.parentId != null ? parId.get(n.parentId) : undefined;
    while (parent && !vus.has(parent.id) && !lus.has(parent.id) && !ancetres.has(parent.id)) {
      vus.add(parent.id);
      ancetres.set(parent.id, { id: parent.id, name: parent.name, parentId: parent.parentId ?? null });
      parent = parent.parentId != null ? parId.get(parent.parentId) : undefined;
    }
  }
  return { ancetres: [...ancetres.values()], masques };
}
