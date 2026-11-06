// Le style de maison du centre — CPGE Al Zahrawi.
//
// Paquet **local** : il entre dans l'image et ne se résout jamais par le
// réseau. Voir `typst/LISEZMOI.md`.
//
// Il ne porte **que du style**. Les données arrivent en littéral Typst,
// écrites par `lib/sis/typst-valeur.ts` ; ce fichier dit comment elles se
// montrent, et rien de ce qu'elles valent.
//
// **Un seul paquet, plusieurs documents.** Le bulletin (chantier 0.04) n'est
// pas le dernier document du SIS : les planches de colle et leurs comptes
// rendus (chantier 0.06) suivront le même chemin — Typst, ce paquet, une
// source par document. Rien ici ne connaît donc « le bulletin », « le
// conseil » ou « l'élève ». Ce que ces fonctions savent, c'est un champ, une
// note, un rang, une voix qui parle — le vocabulaire d'un document
// quelconque du centre. Le vocabulaire d'*un* document précis vit dans son
// propre module (`lib/sis/bulletin.ts`, demain `lib/sis/planche-de-colle.ts`),
// jamais ici.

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
// **Noto Sans Arabic** prend le relais pour l'arabe (6 nov. 2026) : Fira Sans
// n'en a aucun glyphe, et Typst tombait sur DejaVu Sans Mono — de la chasse
// fixe. Une police par écriture ; Typst choisit glyphe par glyphe.
#let police = ("Fira Sans", "Noto Sans Arabic")

/// Le centre, tel que ses documents le nomment.
#let nom-du-centre = "CPGE Al Zahrawi"
#let ville-du-centre = "Rabat"

/// Du condensé : pour les cartouches et les en-têtes de tableau.
#let etroit(corps, poids: "semibold", taille: 7pt, couleur: discret) = text(
  font: police, stretch: 75%, weight: poids, size: taille, fill: couleur, corps)

/// Un intitulé de rubrique.
#let cartouche(titre) = etroit(upper(titre))

// ─── les images du centre ───────────────────────────────────────────────────
//
// **Elles ne sont pas dans ce paquet**, ni dans le dépôt : elles vivent hors de
// l'arborescence git, et un paquet ne lit rien hors de sa racine. La
// composition (`lib/sis/typst.ts`) les copie dans la racine du document, les y
// lit, et les remet ici par `poser-les-images` — en fin de source : on les lit
// en `final()`, la place de la remise n'importe pas. Les noms sont neutres
// (0.04.6) : `logo-gauche`, `logo-droite`, `logo`, `filigrane`. Une image
// absente manque, sans erreur.
#let _images = state("azcpge-images", (:))
#let poser-les-images(..images) = _images.update(images.named())

/// Les logos du centre, chacun à sa place : deux, de part et d'autre ; un
/// seul, du côté que son nom dit ; `logo` seul, à gauche. Rien sans image.
#let logos(hauteur: 11mm, apres: 4.5mm) = context {
  let i = _images.final()
  let im(nom) = image(i.at(nom), height: hauteur)
  let rangee(corps) = block(below: apres, width: 100%, corps)
  if "logo-gauche" in i and "logo-droite" in i {
    rangee(grid(columns: (1fr, 1fr), align: (left + horizon, right + horizon), im("logo-gauche"), im("logo-droite")))
  } else if "logo-gauche" in i {
    rangee(align(left, im("logo-gauche")))
  } else if "logo-droite" in i {
    rangee(align(right, im("logo-droite")))
  } else if "logo" in i {
    rangee(align(left, im("logo")))
  }
}

/// **Le filigrane**, en bas à droite de la page, contre ses bords : le
/// feuillage de l'arbre (Sadik, 28 oct.), ses coupes sur les bords, monté
/// jusqu'au tiers bas, sous un voile blanc pour qu'il reste un fond et que
/// le texte passe devant — à 94 % (Sadik, 28 oct. : deux fois moins visible
/// qu'à 88 %). La page, ou la case d'une planche, donne sa hauteur
/// (`page.height`, lue dans le contexte : `layout` n'y mesure rien).
#let filigrane() = context {
  let i = _images.final()
  if "filigrane" in i {
    let im = image(i.filigrane, height: page.height / 3)
    let t = measure(im)
    place(bottom + right, box(width: t.width, height: t.height, {
      im
      place(top + left, rect(width: t.width, height: t.height, fill: white.transparentize(6%), stroke: none))
    }))
  }
}

/// La mise en page commune à tout document officiel du centre.
///
/// `paysage` : l'A4 couché — les planches d'un groupe, une colonne par élève.
///
/// **Elle ne s'appelle pas `document`** : ce nom est celui d'un élément natif
/// de Typst, et le reprendre le masquerait — `set document(title: …)`
/// désignerait alors cette fonction-ci, et le compilateur refuserait la règle.
///
/// `compacte` : l'en-tête serré d'un document qui doit tenir sur une page —
/// les logos plus bas, le filet plus près (le rapport de colle, 6 nov.).
#let feuille(titre: "", sous-titre: "", centre: nom-du-centre, ville: ville-du-centre, pied: "", paysage: false, compacte: false, corps) = {
  set document(title: titre)

  set page(
    paper: "a4",
    flipped: paysage,
    margin: (x: 16mm, top: 14mm, bottom: 16mm),
    background: filigrane(),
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

  // Les logos gardent leur air, même serrés (Sadik, 6 nov.).
  if compacte { logos(hauteur: 10mm, apres: 4mm) } else { logos() }
  grid(columns: (1fr, auto), align: (left + bottom, right + bottom),
    [
      #text(size: if compacte { 13pt } else { 15pt }, weight: "semibold", tracking: -0.01em)[#centre]
      #h(2mm) #text(size: 9pt, fill: discret)[#ville]
    ],
    [
      #text(size: 10.5pt, weight: "medium")[#titre]
      #if sous-titre != "" [
        #linebreak()
        #align(right, text(size: 8pt, fill: discret)[#sous-titre])
      ]
    ])

  v(if compacte { 1mm } else { 2mm })
  line(length: 100%, stroke: 1.2pt + bordeaux)

  corps
}

/// **Les planches d'un groupe, case à case** (0.22.10) : chaque page a la
/// taille d'une case de la feuille imprimée — la feuille entière, sa moitié,
/// son quart —, que `imposition` pose ensuite *n* par feuille. Rien ne court
/// d'une case à l'autre : chaque planche porte son propre en-tête
/// (`tete-de-planche`), et la case garde 10 mm de chaque côté, coupée ou non.
#let planches(titre: "", largeur: 148.5mm, hauteur: 210mm, corps) = {
  set document(title: titre)
  set page(width: largeur, height: hauteur, margin: (x: 10mm, y: 12mm), background: filigrane())
  set text(font: police, size: 9pt, lang: "fr", fill: encre,
           number-type: "lining", number-width: "tabular")
  set par(leading: 0.62em)
  corps
}

/// **L'imposition** (0.22.10) : les pages d'un PDF déjà composé (`fichier`,
/// `pages` pages), posées `colonnes` × `lignes` par feuille, dans l'ordre de
/// lecture. Les pages restent vectorielles. Des repères de coupe, au bord de
/// la feuille, disent où passer la lame.
#let imposition(fichier, pages, largeur: 297mm, hauteur: 210mm, colonnes: 2, lignes: 1, titre: "") = {
  set document(title: titre)
  let repere(angle) = line(angle: angle, length: 5mm, stroke: 0.4pt + discret)
  set page(width: largeur, height: hauteur, margin: 0pt, background: {
    for i in range(1, colonnes) {
      let x = largeur * i / colonnes
      place(top + left, dx: x, dy: 3mm, repere(90deg))
      place(bottom + left, dx: x, dy: -3mm, repere(90deg))
    }
    for j in range(1, lignes) {
      let y = hauteur * j / lignes
      place(top + left, dx: 3mm, dy: y, repere(0deg))
      place(top + right, dx: -3mm, dy: y, repere(0deg))
    }
  })
  let n = colonnes * lignes
  for debut in range(0, pages, step: n) {
    if debut > 0 { pagebreak() }
    grid(
      columns: (largeur / colonnes,) * colonnes,
      rows: (hauteur / lignes,) * lignes,
      ..range(debut, debut + n).map(k =>
        if k < pages { image(fichier, page: k + 1, width: 100%, height: 100%, fit: "contain") } else [])
    )
  }
}

/// La ligne du centre, en tête de chaque planche : remise seule à l'élève,
/// elle dit d'où elle vient — les logos d'abord, sur chaque case.
#let tete-de-planche(droite: none) = {
  logos(hauteur: 9mm, apres: 3mm)
  grid(
    columns: (1fr, auto), align: (left + bottom, right + bottom),
    [#text(size: 9pt, weight: "semibold")[#nom-du-centre] #h(1.5mm) #text(size: 8pt, fill: discret)[#ville-du-centre]],
    if droite == none [] else { text(size: 7.5pt, fill: discret)[#droite] },
  )
}

/// Une note de l'élève : ce que l'œil doit trouver en premier sur sa ligne.
#let note(v) = if v == none { text(fill: discret)[—] } else {
  text(size: 10pt, weight: "medium")[#v] }

/// Un repère de groupe — moyenne de classe, minimale, maximale. Plus petit et
/// gris : la hiérarchie est **dans** la ligne, pas seulement entre les lignes.
#let repere(v) = if v == none { text(fill: discret, size: 7.5pt)[—] } else {
  text(size: 7.5pt, fill: discret)[#v] }

/// Un rang, avec son effectif. **Un rang nu ne veut rien dire** sans le groupe
/// sur lequel il se compte — pour un bulletin, celui du conseil (règle 15) ;
/// pour une colle, celui du groupe qui compose la même semaine. Le groupe
/// change avec le document ; la façon de l'écrire, non.
#let rang(r, effectif) = if r == none { text(fill: discret, size: 8pt)[—] } else {
  text(size: 8pt)[#r#text(fill: discret)[\/#effectif]] }

/// Le sens d'écriture d'un texte, à sa première lettre : `rtl` pour l'arabe
/// (6 nov. 2026). Un texte qui n'est pas une chaîne garde le sien.
#let sens-de(texte) = if type(texte) == str {
  let l = texte.find(regex("\\p{L}"))
  if l != none and l.contains(regex("[\\p{Arabic}\\p{Hebrew}]")) { rtl } else { auto }
} else { auto }

/// Une appréciation : le texte de l'auteur, tel quel, ou un tiret — dans son
/// sens d'écriture.
#let appreciation(texte) = if texte == none or texte == "" {
  text(fill: discret, size: 8.5pt)[—] } else [#set text(size: 8.5pt, dir: sens-de(texte)); #texte]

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

/// **Le bandeau de champs : ce que tout le monde cherche d'abord.**
///
/// Un fond de marque, des champs labellisés, et une **vedette** optionnelle —
/// le chiffre qui compte, mis en évidence à droite. Aucun des deux ne connaît
/// le nom d'un champ : c'est l'appelant qui sait qu'un bulletin montre
/// l'élève et sa moyenne générale, qu'une planche de colle montre la matière
/// et le créneau, qu'un compte rendu montre le colleur et la note du jour.
///
/// Chaque champ est un dictionnaire `(titre: ..., valeur: ...)`, avec en
/// options `taille` (11pt par défaut), `poids` (`"regular"` par défaut) et
/// `largeur` (`auto` par défaut — passer `1.6fr` au champ qui doit dominer,
/// comme le nom d'un élève sur son bulletin).
///
/// `vedette`, s'il est donné, suit la même forme et se pose en dernière
/// colonne, alignée à droite, dans le bordeaux du centre.
#let bandeau(vedette: none, ..champs) = {
  let normal = (titre: "", valeur: none, taille: 11pt, poids: "regular", largeur: auto)

  // **Étiqueté, pas comparé.** Marquer la vedette par un drapeau porté à côté
  // du champ, plutôt que de la retrouver par égalité structurelle une fois
  // fusionnée avec `normal` : deux dictionnaires « égaux en apparence » ne le
  // resteraient pas après fusion, et la vedette perdrait sa couleur en
  // silence.
  // Entre parenthèses : Typst termine une expression à la fin de la ligne, et
  // seules les parenthèses l'autorisent à continuer sur la suivante.
  let etiquetes = (
    champs.pos().map(c => (champ: c, vedette: false))
      + if vedette != none { ((champ: vedette, vedette: true),) } else { () }
  )

  let rendu = e => {
    let c = normal + e.champ
    [
      #cartouche[#c.titre]
      #linebreak()
      #text(size: c.taille, weight: c.poids, fill: if e.vedette { bordeaux } else { encre })[#c.valeur]
    ]
  }

  block(fill: creme, inset: (x: 5mm, y: 4mm), radius: 1.5mm, width: 100%)[
    #grid(
      columns: etiquetes.map(e => (normal + e.champ).largeur),
      column-gutter: 6mm,
      align: etiquetes.map(e => if e.vedette { right } else { left }),
      ..etiquetes.map(rendu)
    )
  ]
}

/// **Une voix qui parle : le seul bloc que le style destine à un humain.**
///
/// Le filet bordeaux et le fond de marque disent « ce qui suit est écrit par
/// quelqu'un, pas calculé » — l'appréciation d'un conseil, la remarque d'un
/// colleur sur une prestation, peu importe qui. Le bloc ne le sait pas et n'a
/// pas à le savoir.
#let voix(texte) = block(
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

/// **Une pastille** — une donnée courte mise en valeur : une matière, une
/// note. Dans le bordeaux du centre, sur son fond pâli.
#let pastille(corps, taille: 8.5pt) = box(
  fill: bordeaux.lighten(88%), radius: 2mm, inset: (x: 2mm, y: 0.9mm),
  text(size: taille, weight: "semibold", fill: bordeaux)[#corps])

/// **Une zone titrée** — un intitulé sur fond de marque, ce qu'il résume à
/// droite (une note, un état), puis son contenu. La forme des zones de la
/// modale d'évaluation (0.22, lot 7.2) ; elle se coupe d'une page à l'autre
/// quand son contenu la déborde.
///
/// `serre` : l'intitulé et le contenu au plus près — pour un document qui
/// doit tenir sur une page (le rapport de colle, 6 nov.). `au-dessus` : l'écart
/// avec ce qui précède. `coupable: false` : la zone passe entière à la page
/// suivante plutôt que de laisser son intitulé seul.
#let zone(titre, droite: none, serre: false, au-dessus: auto, coupable: true, corps) = block(width: 100%, stroke: 0.5pt + filet, radius: 1.5mm, breakable: coupable, above: au-dessus)[
  #block(width: 100%, fill: creme, inset: (x: 3mm, y: if serre { 1.2mm } else { 2mm }), radius: (top: 1.5mm), below: 0pt, sticky: true)[
    #grid(columns: (1fr, auto), align: (left + horizon, right + horizon),
      text(size: if serre { 9pt } else { 9.5pt }, weight: "semibold")[#titre],
      if droite == none [] else [#droite])
  ]
  #block(width: 100%, inset: if serre { (x: 3mm, y: 2.2mm) } else { 3mm }, above: 0pt)[#corps]
]

/// Un champ : son intitulé en cartouche, sa valeur dessous.
#let champ(titre, valeur) = [#cartouche[#titre] \ #text(size: 9.5pt)[#valeur]]
