import { enoncesEnTypst, entete, textesDesEnonces, type EnoncesDePlanche, type EnteteDePlanche } from '@/lib/sis/planche';
import { PREAMBULE_PAR_DEFAUT, type Commande } from '@/lib/lms/preambule';
import { valeurTypst } from '@/lib/sis/typst-valeur';
import { blocsParSens } from '@/lib/sis/blocs-par-sens';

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
    // Coupées là où leur sens d'écriture change (6 nov.), comme l'énoncé.
    observations: ev.observations ? blocsParSens(ev.observations).map((b) => ({ texte: b.texte, rtl: b.sens === 'rtl' })) : null,
    enonces: textesDesEnonces(enonces)
  });

  return `#[
#let d = ${d}

#show: feuille.with(
  titre: [Rapport de colle],
  pied: [#d.classe · #d.matiere · #d.creneau],
  compacte: true,
)

// **Tenir sur une page** (Sadik, 6 nov.) : l'énoncé prend la place ; le
// reste se serre — **sans sacrifier les règles de la mise en forme** (même
// jour) : un titre reste plus loin de ce qui le précède que de ce qui le
// suit, un paragraphe se détache du suivant, une formule a son air. Plus
// serré que Typst (1,2 em entre paragraphes), pas au-delà. Ces règles ne
// valent que pour ce rapport.
#set par(spacing: 0.9em)
#show heading: set text(size: 10.5pt)
#show heading: set block(above: 1.4em, below: 0.65em)
#show math.equation.where(block: true): set block(above: 0.8em, below: 0.8em)
#set list(spacing: 0.65em)
#set enum(spacing: 0.65em)

// **L'élève en tête**, sous le filet (Sadik, 30 sept.) : son nom, sa
// matière, sa note sur une ligne ; dessous, la colle en une ligne de
// données, l'année à droite (6 nov.).
#v(1.6mm)
#grid(columns: (1fr, auto), align: (left + bottom, right + bottom), column-gutter: 4mm,
  // La classe suit le nom, comme sur la carte du rapport à l'écran (6 nov.).
  [#text(size: 17pt, weight: "bold", tracking: -0.015em)[#d.eleve] #h(1.5mm) #text(size: 11pt, fill: discret)[#d.classe] #h(2mm) #pastille(d.matiere, taille: 8pt)],
  if d.absent [#text(size: 15pt, weight: "semibold", fill: discret)[Absent]]
  else [#text(size: 20pt, weight: "bold", fill: bordeaux)[#nombre(d.note)] #text(size: 10pt, fill: discret)[\\/ #nombre(d.bareme)]])
#v(0.6mm)
#grid(columns: (1fr, auto), align: (left + top, right + top), column-gutter: 4mm,
  text(size: 8.5pt, fill: discret)[
    #text(fill: encre)[#d.colleur] · #d.creneau
    #if d.salle != none [· salle #d.salle]
    #if d.groupe != none [· groupe #d.groupe]
    #if d.programme != none [\\ Programme : #text(fill: encre)[#d.programme]]
  ],
  text(size: 8pt, fill: discret)[#d.annee])
${
  enonces === null
    ? ''
    : `
#zone([Énoncé], serre: true, au-dessus: 3mm)[
${enoncesEnTypst(enonces, 'zone')}
]`
}

#zone([Évaluation], serre: true, au-dessus: 2.5mm, coupable: false, droite: if d.absent [#pastille[Absent]] else [#pastille[#nombre(d.note) \\/ #nombre(d.bareme)]])[
  #if not d.absent and d.rubriques.len() > 0 [
    // **Compacte** : trois rubriques par ligne, chacune sa note et son maximum.
    #grid(columns: (1fr, 1fr, 1fr), column-gutter: 2.5mm, row-gutter: 1.5mm,
      ..d.rubriques.map(r => block(width: 100%, stroke: 0.4pt + filet, radius: 1mm, inset: (x: 2.2mm, y: 1.3mm))[
        #text(size: 8.5pt)[#r.libelle]
        #h(1fr)
        #note(nombre(r.note))
        #repere[\\/ #nombre(r.maximum)]
      ]))
  ]
  // Du Markdown et des formules, comme l'écran les rend (13 oct.) : par
  // cmarker et mitex, comme l'énoncé — jamais du code. L'intitulé touche
  // son bloc (6 nov.).
  #v(1mm)
  #stack(spacing: 1.2mm,
    cartouche[Observations],
    voix(if d.observations == none or d.observations.all(b => b.texte.trim() == "") { none } else {
      d.observations.map(b => {
        // Un \`set\` dans un \`if\` ne vaut que dans le \`if\` : le sens se pose ici.
        set text(dir: if b.rtl { rtl } else { auto })
        cmarker.render(b.texte, math: maths, html: html-du-centre, raw-typst: false, set-document-title: false)
      }).join()
    }))
]
]`;
}
