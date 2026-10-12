import type { AnnonceAModifier, PublicPossible } from '@/components/lms/types';

/**
 * **Le public d'une annonce, replacé dans la modale** (chantier 0.34.3) —
 * une classe retenue entière coche ses élèves ; un élève nommé, sa classe ;
 * un professeur nommé, les matières où il paraît. Ce que la modale propose
 * seul compte : une classe ou une personne sortie de l'année s'efface. Pur.
 */
export function publicDansLaModale(a: Pick<AnnonceAModifier, 'classes' | 'personnes'>, possible: PublicPossible) {
  const nommes = new Set(a.personnes);
  const proposees = new Set(possible.classes.map((c) => c.id));
  const retenues = a.classes.filter((c) => proposees.has(c));
  const elevesNommes = possible.eleves.filter((e) => nommes.has(e.id));
  const deLaClasse = possible.eleves.filter((e) => e.classeIds.some((c) => retenues.includes(c)));
  const professeurs = new Set(possible.professeurs.filter((p) => nommes.has(p.id)).map((p) => p.id));
  return {
    classes: new Set([...retenues, ...elevesNommes.flatMap((e) => e.classeIds)]),
    eleves: new Set([...deLaClasse, ...elevesNommes].map((e) => e.id)),
    matieres: new Set(possible.matieres.filter((m) => m.professeurIds.some((p) => professeurs.has(p))).map((m) => m.id)),
    professeurs
  };
}
