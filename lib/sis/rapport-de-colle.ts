import { enoncesEnTypst, type Depot, type EnteteDePlanche } from '@/lib/sis/planche';
import { valeurTypst } from '@/lib/sis/typst-valeur';

/**
 * **Le rapport de colle d'un élève** (chantier 0.22, lot 8) — ce que le
 * colleur lui envoie : la note, rubrique par rubrique, ses observations, puis
 * la planche qu'il a traitée. Même chaîne que la planche et le bulletin : le
 * style vient du paquet du centre, les données arrivent en littéral.
 *
 * La note est celle que l'évaluation calcule (la somme des rubriques) ; ce
 * fichier ne compte rien.
 */
export interface EvaluationDuRapport {
  absent: boolean;
  /** La note de la colle, nulle pour un absent. */
  note: number | null;
  bareme: number;
  rubriques: Array<{ libelle: string; note: number | null; maximum: number }>;
  observations: string | null;
}

const IMPORTS = [
  '#import "@local/azcpge:0.1.0": *',
  '#import "@preview/cmarker:0.1.10"',
  '#import "@preview/mitex:0.2.7": mitex'
].join('\n');

export function sourceDuRapport(e: EnteteDePlanche, ev: EvaluationDuRapport, enonces: string | Depot | null): string {
  const d = valeurTypst({
    eleve: e.eleve,
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    groupe: e.groupe,
    programme: e.programme,
    annee: `Année ${e.annee}`,
    absent: ev.absent,
    note: ev.note,
    bareme: ev.bareme,
    rubriques: ev.rubriques,
    observations: ev.observations,
    enonces: typeof enonces === 'string' ? enonces : ''
  });

  return `${IMPORTS}

#let d = ${d}

#show: feuille.with(
  titre: [Rapport de colle],
  sous-titre: d.annee,
  pied: [#d.classe · #d.matiere · #d.creneau],
)

#v(4mm)
#bandeau(
  vedette: (titre: "Note", valeur: if d.absent [Absent] else [#nombre(d.note) #text(size: 9pt, fill: discret)[\\/ #nombre(d.bareme)]], taille: 17pt, poids: "semibold"),
  (titre: "Élève", valeur: d.eleve, taille: 13pt, poids: "medium", largeur: 1.6fr),
  (titre: "Matière", valeur: d.matiere),
  (titre: "Colleur", valeur: d.colleur),
  (titre: "Créneau", valeur: d.creneau),
)

#v(2mm)
#grid(columns: (auto, 1fr), column-gutter: 3mm, row-gutter: 1.5mm,
  ..if d.groupe != none { (cartouche[Groupe], [#d.groupe]) } else { () },
  ..if d.programme != none { (cartouche[Programme], [#d.programme]) } else { () },
)

#if not d.absent and d.rubriques.len() > 0 [
  #v(5mm)
  #cartouche[Évaluation]
  #v(1.5mm)
  // **Compacte, comme la modale** (lot 7.2) : trois rubriques par ligne,
  // chacune son libellé, sa note et son maximum.
  #grid(
    columns: (1fr, 1fr, 1fr),
    column-gutter: 3mm,
    row-gutter: 2mm,
    ..d.rubriques.map(r => block(width: 100%, stroke: 0.4pt + filet, radius: 1mm, inset: (x: 2.5mm, y: 2mm))[
      #text(size: 8.5pt)[#r.libelle]
      #h(1fr)
      #note(nombre(r.note))
      #repere[\\/ #nombre(r.maximum)]
    ])
  )
]

#v(4mm)
#cartouche[Observations]
#v(1.5mm)
#voix(d.observations)
${
  enonces === null
    ? ''
    : `
#pagebreak()
#cartouche[Planche]
#v(2mm)
${enoncesEnTypst(enonces, false)}`
}
`;
}
