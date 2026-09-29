import { rangDuJour } from '@/lib/sis/recurrence';
import { valeurTypst } from '@/lib/sis/typst-valeur';

/**
 * **La source Typst d'une planche de colle** (chantier 0.22, lot 6) — le
 * deuxième étage de la chaîne (voir `typst/LISEZMOI.md`) : le style vient du
 * paquet du centre (`feuille`, `bandeau`), les données arrivent en littéral
 * (`valeurTypst`), les énoncés en Markdown.
 *
 * **Les énoncés passent par cmarker, `raw-typst: false`** (journal, 26 sept.) :
 * un commentaire `<!--raw-typst … -->` y serait exécuté sinon. Une planche ne
 * compose que ce que le colleur a écrit. Les formules `$…$` passent par
 * mitex ; les images Markdown ne lisent rien (pas de `scope` d'image).
 *
 * Pur : la composition (`composer`) est ailleurs.
 */
export interface EnteteDePlanche {
  matiere: string;
  colleur: string;
  classe: string;
  /** Le jour et l'heure, tels qu'on les lit : « lundi 28/09 · 12:00–13:00 ». */
  creneau: string;
  salle: string | null;
  groupe: string | null;
  /** La planche est celle d'un élève : chacun a son sujet. */
  eleve: string;
  programme: string | null;
  /** `2026-2027`. */
  annee: string;
}

const IMPORTS = [
  '#import "@local/azcpge:0.1.0": *',
  '#import "@preview/cmarker:0.1.10"',
  '#import "@preview/mitex:0.2.7": mitex'
].join('\n');

/** `continu` : une seule page, aussi haute que le contenu — l'aperçu. */
export function sourceDeLaPlanche(e: EnteteDePlanche, enonces: string, continu = false): string {
  const d = valeurTypst({
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    salle: e.salle,
    groupe: e.groupe,
    eleve: e.eleve,
    programme: e.programme,
    annee: `Année ${e.annee}`,
    enonces
  });
  return `${IMPORTS}

#let d = ${d}

#show: feuille.with(
  titre: [Planche de colle],
  sous-titre: d.annee,
  pied: d.classe,
  continu: ${continu},
)

#v(4mm)
#bandeau(
  (titre: "Élève", valeur: d.eleve, taille: 13pt, poids: "medium", largeur: 1.4fr),
  (titre: "Matière", valeur: d.matiere),
  (titre: "Colleur", valeur: d.colleur),
  (titre: "Créneau", valeur: d.creneau),
  (titre: "Salle", valeur: if d.salle == none [—] else [#d.salle]),
)

#v(2mm)
#grid(columns: (auto, 1fr), column-gutter: 3mm, row-gutter: 1.5mm,
  ..if d.groupe != none { (cartouche[Groupe], [#d.groupe]) } else { () },
  ..if d.programme != none { (cartouche[Programme], [#d.programme]) } else { () },
)

#v(5mm)
#cmarker.render(d.enonces, math: mitex, raw-typst: false, set-document-title: false)
`;
}

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Deux heures murales → `lundi 28/09 · 12:00–13:00`, sans passer par `Date`. */
export function creneauAffiche(debut: string, fin: string): string {
  const jour = debut.slice(0, 10);
  return `${JOURS[rangDuJour(jour)]} ${jour.slice(8, 10)}/${jour.slice(5, 7)} · ${debut.slice(11, 16)}–${fin.slice(11, 16)}`;
}
