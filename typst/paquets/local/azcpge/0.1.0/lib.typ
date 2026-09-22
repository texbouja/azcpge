// Le style de maison du centre — CPGE Al Zahrawi.
//
// Paquet **local** : il entre dans l'image et ne se résout jamais par le
// réseau. Voir `typst/LISEZMOI.md`.
//
// Il ne porte **que du style**. Les données arrivent en littéral Typst,
// écrites par `lib/sis/typst-valeur.ts` ; ce fichier dit comment elles se
// montrent, et rien de ce qu'elles valent.

// ─── les couleurs du centre ─────────────────────────────────────────────────
//
// **Elles ne sont pas écrites ici.** `couleurs.json` est posé à côté de ce
// fichier, et il est engendré depuis `marque/couleurs.json`, la source unique
// du dépôt. Un paquet Typst **ne sort pas de sa racine** — vérifié :
// « path would escape the package root » — d'où la copie, qu'une épreuve
// garde alignée.
#let _c = json("couleurs.json")

/// La couleur de l'institution. Elle dit « le centre », jamais « attention ».
#let bordeaux = rgb(_c.bordeaux)
/// **Le signal.** C'est la couleur que le bordeaux ne peut pas porter :
/// marque de l'institution, il ne peut pas aussi marquer le problème.
#let teal = rgb(_c.teal)
#let creme = rgb(_c.creme)
/// Un noir **chaud** : un gris-bleu ardoise sur une crème beige fait un voile sale.
#let encre = rgb(_c.encre)
#let discret = rgb(_c.discret)
/// La crème assombrie — un filet froid trancherait à chaque ligne du tableau.
#let filet = rgb(_c.filet)

// **Fira Sans**, la police du socle. Typst fond Fira Sans Condensed dans la
// *même* famille, à `stretch: 75%` — la hiérarchie s'obtient donc par la
// largeur, sans appeler un second caractère.
#let police = "Fira Sans"

/// Du condensé : pour les cartouches et les en-têtes de tableau.
#let etroit(corps, poids: "semibold", taille: 7pt, couleur: discret) = text(
  font: police, stretch: 75%, weight: poids, size: taille, fill: couleur, corps)

/// Un intitulé de rubrique.
#let cartouche(titre) = etroit(upper(titre))

/// La mise en page commune à tout document officiel du centre.
///
/// **Elle ne s'appelle pas `document`** : ce nom est celui d'un élément natif
/// de Typst, et le reprendre le masquerait — `set document(title: …)`
/// désignerait alors cette fonction-ci, et le compilateur refuserait la règle.
#let feuille(titre: "", sous-titre: "", centre: "CPGE Al Zahrawi", ville: "Rabat", pied: "", corps) = {
  set document(title: titre)

  set page(
    paper: "a4",
    margin: (x: 16mm, top: 14mm, bottom: 16mm),
    footer: context [
      #set text(font: police, size: 7pt, fill: discret)
      #line(length: 100%, stroke: 0.4pt + filet)
      #v(1.2mm)
      #grid(columns: (1fr, auto, 1fr), align: (left, center, right),
        pied, centre,
        [#counter(page).display("1")/#counter(page).final().first()])
    ],
  )

  // **Chiffres tabulaires.** Sans eux, un `1` est plus étroit qu'un `8` et la
  // colonne des moyennes ondule — le premier défaut qu'un œil repère sur un
  // tableau de notes.
  set text(font: police, size: 9pt, lang: "fr", fill: encre,
           number-type: "lining", number-width: "tabular")
  set par(leading: 0.62em)

  grid(columns: (1fr, auto), align: (left + bottom, right + bottom),
    [
      #text(size: 15pt, weight: "semibold", tracking: -0.01em)[#centre]
      #h(2mm) #text(size: 9pt, fill: discret)[#ville]
    ],
    [
      #text(size: 10.5pt, weight: "medium")[#titre]
      #linebreak()
      #align(right, text(size: 8pt, fill: discret)[#sous-titre])
    ])

  v(2mm)
  line(length: 100%, stroke: 1.2pt + bordeaux)

  corps
}

/// Une note de l'élève : ce que l'œil doit trouver en premier sur sa ligne.
#let note(v) = if v == none { text(fill: discret)[—] } else {
  text(size: 10pt, weight: "medium")[#v] }

/// Un repère de groupe — moyenne de classe, minimale, maximale. Plus petit et
/// gris : la hiérarchie est **dans** la ligne, pas seulement entre les lignes.
#let repere(v) = if v == none { text(fill: discret, size: 7.5pt)[—] } else {
  text(size: 7.5pt, fill: discret)[#v] }

/// Un rang, avec son effectif. **Un rang nu ne veut rien dire** sans le groupe
/// sur lequel il se compte — et ce groupe est celui du conseil (règle 15).
#let rang(r, effectif) = if r == none { text(fill: discret, size: 8pt)[—] } else {
  text(size: 8pt)[#r#text(fill: discret)[\/#effectif]] }

/// Une appréciation : le texte de l'auteur, tel quel, ou un tiret.
#let appreciation(texte) = if texte == none or texte == "" {
  text(fill: discret, size: 8.5pt)[—] } else { text(size: 8.5pt)[#texte] }

/// Ce qui manque et devrait être là.
///
/// **En teal, jamais en rouge.** La couleur de marque du centre est déjà un
/// rouge : demander au lecteur de distinguer « institution » de « problème »
/// à la nuance près, c'est le lui demander en vain. Le teal est assez loin du
/// bordeaux pour qu'aucune confusion ne soit possible — c'est précisément son
/// rôle.
#let manque(texte) = text(size: 8.5pt, weight: "medium", fill: teal)[#texte]

/// Un chiffre du document, à deux décimales et virgule française.
/// `none` rend un tiret — **une moyenne absente n'est pas une moyenne nulle**.
#let nombre(v) = if v == none { text(fill: discret)[—] } else {
  [#{ let s = str(calc.round(v, digits: 2)); s.replace(".", ",") }] }

/// Le bandeau d'identité : ce que tout le monde cherche d'abord.
#let identite(eleve: "", classe: "", rang-general: none, effectif: 0, moyenne: none) = block(
  fill: creme, inset: (x: 5mm, y: 4mm), radius: 1.5mm, width: 100%,
)[
  #grid(columns: (1.6fr, auto, auto, auto), column-gutter: 6mm,
        align: (left, left, left, right),
    [ #cartouche[Élève] #linebreak() #text(size: 13pt, weight: "medium")[#eleve] ],
    [ #cartouche[Classe] #linebreak() #text(size: 11pt)[#classe] ],
    [ #cartouche[Rang général] #linebreak() #text(size: 11pt)[#rang(rang-general, effectif)] ],
    [
      #cartouche[Moyenne générale]
      #linebreak()
      #text(size: 17pt, weight: "semibold", fill: bordeaux)[#nombre(moyenne)]
    ])
]

/// Le bloc de l'appréciation du conseil — la voix humaine du document.
#let mot-du-conseil(texte) = block(
  width: 100%, inset: (left: 4mm, rest: 3mm),
  stroke: (left: 2pt + bordeaux), fill: creme,
)[#appreciation(texte)]

/// Le pavé de visa. **Un bulletin est un document qu'on signe.**
#let visa(gauche: "Le chef d’établissement", droite: "Signature des responsables") = {
  v(1fr)
  grid(columns: (1fr, 1fr), column-gutter: 12mm,
    [ #cartouche(gauche) #v(12mm) #line(length: 60%, stroke: 0.4pt + filet) ],
    [ #cartouche(droite) #v(12mm) #line(length: 60%, stroke: 0.4pt + filet) ])
}
