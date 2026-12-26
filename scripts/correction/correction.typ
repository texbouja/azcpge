// Gabarit de correction de copies scannées.
// Chaque page du scan reçoit une marge droite pour les commentaires ;
// une fiche de notes est placée en tête.
// Coordonnées des annotations : pixels du rendu à 110 dpi d'une page A4 (909 x 1286).

#let px = 841pt / 1286
#let W0 = 595pt
#let MARGIN = 200pt
#let rouge = rgb("#c0392b")
#let vert = rgb("#1e8449")
#let orange = rgb("#b9770e")
#let bleu = rgb("#1f4e79")

#let setup(body) = {
  set text(font: ("Fontin", "DejaVu Sans"), lang: "fr", size: 10pt)
  show math.equation: set text(font: "Euler Math")
  set page(width: W0 + MARGIN, height: 841pt, margin: 0pt)
  set par(justify: false, leading: 0.45em)
  body
}

// ---- constructeurs d'annotations ----
#let score(y, q, s) = (kind: "score", y: y, q: q, s: s)
#let note(y, body) = (kind: "note", y: y, body: body)
#let ok(x, y) = (kind: "ok", x: x, y: y)
#let ko(x, y) = (kind: "ko", x: x, y: y)

#let fmt(x) = {
  let s = str(calc.round(x, digits: 2))
  s.replace(".", ",")
}

#let badge(q, s) = box(fill: rouge, inset: (x: 5pt, y: 3pt), radius: 3pt,
  text(fill: white, weight: "bold", size: 11pt)[#q #h(5pt) #s])

// ---- une page du scan ----
#let scan-page(img, anns) = page({
  place(top + left, image(img, width: W0, height: 841pt))
  place(top + left, dx: W0, rect(width: MARGIN, height: 841pt, fill: rgb("#fbf3f2"), stroke: none))
  place(top + left, line(start: (W0, 0pt), end: (W0, 841pt), stroke: 0.8pt + rouge))
  for a in anns.filter(a => a.kind in ("ok", "ko")) {
    place(top + left, dx: a.x * px - 6pt, dy: a.y * px - 10pt,
      text(font: "DejaVu Sans", size: 15pt, fill: if a.kind == "ok" { vert } else { rouge },
        if a.kind == "ok" { "✓" } else { "✗" }))
  }
  context {
    let last = 8pt
    for a in anns.filter(a => a.kind in ("score", "note")) {
      let y = calc.max(a.y * px - 6pt, last)
      let body = if a.kind == "score" { badge(a.q, a.s) } else {
        block(width: MARGIN - 14pt, text(size: 9.5pt, fill: rouge, a.body))
      }
      place(top + left, dx: W0 + 7pt, dy: y, body)
      if a.kind == "score" {
        place(top + left, line(start: (W0 - 18pt, a.y * px), end: (W0 + 7pt, y + 8pt),
          stroke: (paint: rouge, thickness: 0.7pt, dash: "dashed")))
      }
      last = y + measure(body).height + 4pt
    }
  }
})

// ---- fiche de notes ----
// blocs : tableau de (titre: ..., lignes: ((q, pts, bareme, commentaire), ...))
#let grade-sheet(titre, eleve, blocs, appreciation) = page(margin: (x: 40pt, y: 36pt), {
  text(size: 20pt, fill: bleu, weight: "bold", titre)
  v(-2pt)
  text(size: 12pt, eleve)
  v(6pt)
  let gt = 0
  let gb = 0
  for b in blocs {
    let t = b.lignes.map(l => l.at(1)).sum()
    let bb = b.lignes.map(l => l.at(2)).sum()
    gt += t
    gb += bb
    block(below: 4pt, grid(columns: (1fr, auto),
      text(size: 13pt, fill: bleu, weight: "bold", b.titre),
      text(size: 13pt, fill: bleu, weight: "bold")[#fmt(t) / #bb]))
    line(length: 100%, stroke: 0.6pt + bleu)
    table(
      columns: (34pt, 48pt, 1fr),
      stroke: none,
      inset: (x: 3pt, y: 3.4pt),
      align: (left, right, left),
      ..b.lignes.map(l => {
        let (q, p, bar, com) = l
        let col = if p == bar { vert } else if p == 0 { rouge } else { orange }
        (text(weight: "bold", q), text(fill: col, weight: "bold")[#fmt(p) / #bar], text(size: 11pt, com))
      }).flatten()
    )
    v(4pt)
  }
  text(size: 17pt, fill: rouge, weight: "bold")[Note globale : #fmt(gt) / #gb]
  v(4pt)
  text(size: 13pt, fill: bleu, weight: "bold")[Appréciation]
  v(-4pt)
  par(justify: true, text(size: 11.5pt, appreciation))
})

// ---- document complet ----
// pages : dictionnaire "numéro de page" -> tableau d'annotations
#let correction(dir, npages, sheet, pages) = {
  sheet
  let w = str(npages).len()
  for i in range(1, npages + 1) {
    let n = str(i)
    while n.len() < w { n = "0" + n }
    scan-page(dir + "/p-" + n + ".jpg", pages.at(str(i), default: ()))
  }
}
