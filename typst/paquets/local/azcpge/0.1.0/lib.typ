// Le style de maison du centre — CPGE Al Zahrawi.
//
// Paquet **local** : il entre dans l'image et ne se résout jamais par le
// réseau. Voir `typst/LISEZMOI.md`.
//
// Il ne porte **que du style**. Les données arrivent en littéral Typst,
// écrites par `lib/sis/typst-valeur.ts` ; ce fichier dit comment elles se
// montrent, et rien de ce qu'elles valent.

#let encre = rgb("#1a1a1a")
#let trait = rgb("#c9c9c9")
#let discret = rgb("#6b6b6b")
#let alerte = rgb("#a11")

// **Liberation Sans**, fournie par l'image. Metric-compatible avec Arial :
// un bulletin imprimé ici et relu ailleurs garde ses sauts de ligne.
#let police = "Liberation Sans"
#let police-titre = "Liberation Serif"

/// La mise en page commune à tout document officiel du centre.
///
/// - `titre` : ce qui s'écrit en tête et dans les propriétés du PDF ;
/// - `centre` : le nom du centre, tel qu'il doit apparaître ;
/// - `pied` : ce qui s'écrit en bas de chaque page, à gauche.
///
/// **Elle ne s'appelle pas `document`** : ce nom est celui d'un élément natif
/// de Typst, et le reprendre le masquerait — `set document(...)` désignerait
/// alors cette fonction-ci, et le compilateur refuserait la règle.
#let feuille(titre: "", centre: "", pied: "", corps) = {
  set document(title: titre)

  set page(
    paper: "a4",
    margin: (x: 18mm, y: 16mm),
    footer: context [
      #set text(size: 7.5pt, fill: discret)
      #grid(
        columns: (1fr, auto),
        align: (left, right),
        pied,
        [#counter(page).display("1") / #counter(page).final().first()],
      )
    ],
  )

  set text(font: police, size: 9.5pt, fill: encre, lang: "fr")
  set par(justify: false, leading: 0.6em)

  // Un trait, pas un cadre : le tableau d'un bulletin se lit en lignes.
  set table(stroke: (x, y) => (bottom: 0.4pt + trait))

  if centre != "" or titre != "" {
    block(width: 100%, below: 8mm)[
      #set text(font: police-titre)
      #if centre != "" [#text(size: 13pt, weight: "bold")[#centre]]
      #if titre != "" [
        #v(1mm)
        #text(size: 10.5pt, fill: discret)[#titre]
      ]
      #v(2mm)
      #line(length: 100%, stroke: 0.6pt + encre)
    ]
  }

  corps
}

/// Un intitulé de section : discret, en petites capitales espacées.
#let section(titre) = block(above: 6mm, below: 2mm)[
  #text(size: 8pt, weight: "bold", tracking: 0.08em, fill: discret)[#upper(titre)]
]

/// Une paire « intitulé : valeur », pour les en-têtes d'identité.
#let champ(intitule, valeur) = [
  #text(size: 8pt, fill: discret)[#intitule] #h(2mm) #valeur
]

/// Un nombre tel qu'un bulletin le montre : deux décimales, ou un tiret quand
/// il n'y a rien. **Rien n'est zéro** — une moyenne absente n'est pas une
/// moyenne nulle, et le tiret le dit.
#let nombre(v) = {
  if v == none { text(fill: discret)[—] } else { str(v) }
}

/// Une appréciation : le texte de l'auteur, tel quel, ou un tiret.
#let appreciation(texte) = {
  if texte == none or texte == "" {
    text(fill: discret, size: 8.5pt)[—]
  } else {
    text(size: 8.5pt)[#texte]
  }
}

/// Ce qui manque et qui devrait être là. En rouge, parce qu'un document
/// incomplet doit se voir avant d'être signé.
#let manque(texte) = text(fill: alerte, size: 8.5pt, weight: "medium")[#texte]
