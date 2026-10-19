import { enoncesEnTypst, entete, textesDesEnonces, type EnoncesDePlanche, type EnteteDePlanche } from '@/lib/sis/planche';
import { PREAMBULE_PAR_DEFAUT, type Commande } from '@/lib/lms/preambule';
import { valeurTypst } from '@/lib/sis/typst-valeur';

/**
 * **Le rapport de colle d'un élève** (chantier 0.22, lot 8) — ce que le
 * colleur lui envoie : la note, rubrique par rubrique, ses observations
 * (Markdown et formules, comme l'énoncé), puis la planche qu'il a traitée. Même chaîne que la planche et le bulletin : le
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

export function sourceDuRapport(e: EnteteDePlanche, ev: EvaluationDuRapport, enonces: EnoncesDePlanche | null, preambule: readonly Commande[] = PREAMBULE_PAR_DEFAUT): string {
  return `${entete(preambule)}\n\n${rapportEnBloc(e, ev, enonces)}`;
}

/**
 * **Plusieurs rapports, un seul document** (0.22.2, lot 7) — un par page au
 * moins, chacun dans son bloc : sa feuille, son pied, ses données. Une seule
 * composition, plutôt qu'autant que de rapports.
 */
export function sourceDesRapports(
  rapports: Array<{ entete: EnteteDePlanche; evaluation: EvaluationDuRapport; enonces: EnoncesDePlanche | null }>,
  preambule: readonly Commande[] = PREAMBULE_PAR_DEFAUT
): string {
  return `${entete(preambule)}\n\n${rapports.map((r) => rapportEnBloc(r.entete, r.evaluation, r.enonces)).join('\n\n')}`;
}

/** Un rapport dans son bloc : ses `#let` et sa feuille ne débordent pas sur le suivant. */
function rapportEnBloc(e: EnteteDePlanche, ev: EvaluationDuRapport, enonces: EnoncesDePlanche | null): string {
  const d = valeurTypst({
    eleve: e.eleve,
    matiere: e.matiere,
    colleur: e.colleur,
    classe: e.classe,
    creneau: e.creneau,
    groupe: e.groupe,
    salle: e.salle,
    programme: e.programme,
    annee: `Année ${e.annee}`,
    absent: ev.absent,
    note: ev.note,
    bareme: ev.bareme,
    rubriques: ev.rubriques,
    observations: ev.observations,
    enonces: textesDesEnonces(enonces)
  });

  return `#[
#let d = ${d}

#show: feuille.with(
  titre: [Rapport de colle],
  sous-titre: d.annee,
  pied: [#d.classe · #d.matiere · #d.creneau],
)

// **L'élève en tête**, hors de tout cadre (Sadik, 30 sept.) : son nom est
// ce que le rapport dit d'abord ; la matière en pastille dessous, la note à
// droite.
#v(6mm)
#grid(columns: (1fr, auto), align: (left + bottom, right + bottom), column-gutter: 4mm,
  [
    #text(size: 24pt, weight: "bold", tracking: -0.015em)[#d.eleve]
    #v(1.5mm)
    #pastille(upper(d.matiere))
  ],
  if d.absent [#text(size: 18pt, weight: "semibold", fill: discret)[Absent]]
  else [#text(size: 24pt, weight: "bold", fill: bordeaux)[#nombre(d.note)] #text(size: 11pt, fill: discret)[\\/ #nombre(d.bareme)]])
#v(2mm)
#line(length: 100%, stroke: 0.6pt + filet)

#v(3mm)
#zone([Informations])[
  #grid(columns: (1fr, 1fr, 1fr), column-gutter: 4mm, row-gutter: 3mm,
    ..if d.programme != none { (grid.cell(colspan: 3, champ([Programme], d.programme)),) } else { () },
    champ([Colleur], d.colleur),
    champ([Créneau], d.creneau),
    ..if d.salle != none { (champ([Salle], d.salle),) } else { () },
    ..if d.groupe != none { (champ([Groupe], d.groupe),) } else { () },
  )
]
${
  enonces === null
    ? ''
    : `
#v(3mm)
#zone([Énoncé])[
${enoncesEnTypst(enonces, 'zone')}
]`
}

#v(3mm)
#zone([Évaluation], droite: if d.absent [#pastille[Absent]] else [#pastille[#nombre(d.note) \\/ #nombre(d.bareme)]])[
  #if not d.absent and d.rubriques.len() > 0 [
    // **Compacte** : trois rubriques par ligne, chacune sa note et son maximum.
    #grid(columns: (1fr, 1fr, 1fr), column-gutter: 3mm, row-gutter: 2mm,
      ..d.rubriques.map(r => block(width: 100%, stroke: 0.4pt + filet, radius: 1mm, inset: (x: 2.5mm, y: 2mm))[
        #text(size: 8.5pt)[#r.libelle]
        #h(1fr)
        #note(nombre(r.note))
        #repere[\\/ #nombre(r.maximum)]
      ]))
    #v(3mm)
  ]
  #cartouche[Observations]
  #v(1mm)
  // Du Markdown et des formules, comme l'écran les rend (13 oct.) : par
  // cmarker et mitex, comme l'énoncé — jamais du code.
  #voix(if d.observations == none or d.observations == "" { none } else {
    cmarker.render(d.observations, math: maths, raw-typst: false, set-document-title: false)
  })
]
]`;
}
