# Guide : corriger des copies scannées (procédure et gabarit Typst)

Ce guide décrit la procédure de correction des copies mise au point sur une
machine de bureau (décembre 2026). Il s'adresse à l'instance de Claude qui
tourne sur le serveur de la plateforme. Les outils sont dans
`scripts/correction/` ; la section 5 dit ce qui change sur le serveur.

## 1. Contexte et conventions (choix explicites de l'utilisateur)

- L'utilisateur est professeur de mathématiques (CPGE ou préparation
  aux concours). Les
  devoirs sont écrits en LaTeX avec la classe `cpgedev`, et **publiés sur la
  plateforme** (LMS, un espace commun des professeurs) : un document Markdown
  qui porte l'énoncé, les solutions (`> [!solution]-`) et le barème dans le
  titre de chaque solution — `P2 **(3 pts : limites 1 + existence 2)**` —,
  et les PDF du sujet en pièces.
- **Le sujet se lit sur la plateforme**, jamais d'une copie locale :
  `scripts/correction/sujet.ts` recopie la publication dans le dossier de
  la correction (`sujet/`) et en tire `bareme.json` (questions, points,
  détail, total). Corrige contre ce qui y est écrit.
- Les copies des élèves sont des scans PDF (application vFlat, pages A4,
  595 × 841 pt) placés dans `copies/`.
- **Sortie :** le PDF corrigé est écrit **à côté de l'original**, sous le même
  nom suivi du suffixe `_corrige`. Exemple :
  `copies/elazhari_ds6.pdf` → `copies/elazhari_ds6_corrige.pdf`. Pas de
  sous-dossier.
- **Note :** la note globale est la **note brute**, par exemple `39 / 80`.
  Ne pas la convertir sur 20.
- **Mise en page :** Typst, avec **Fontin** pour le texte et **Euler Math**
  pour les mathématiques. Les commentaires contiennent de vraies formules
  Typst (`$...$`), jamais d'approximations en Unicode.
- **Pistes déjà rejetées :** les polices « manuscrites » (Patrick Hand n'a pas
  de glyphes mathématiques, et il n'existe pas de police manuscrite gratuite
  avec une couverture mathématique complète) et l'annotation en Python avec
  reportlab. Ne pas les reproposer.
- **Ton :** les commentaires et l'appréciation sont en français, sobres et
  précis. Ils disent ce qui manque ou ce qui est faux et indiquent l'argument
  attendu.

## 2. Polices

| Rôle | Police (nom de famille pour Typst) | Origine |
|---|---|---|
| Texte | `Fontin` (Regular, Italic, Bold, SmallCaps) | police libre de Jos Buivenga (exljbris), fichiers `Fontin-*.otf` |
| Maths | `Euler Math` | `Euler-Math.otf`, paquet CTAN `euler-math` (inclus dans TeX Live) |
| Repli / symboles | `DejaVu Sans` | sert pour les marques ✓ et ✗ et comme repli pour les glyphes absents de Fontin |

Points à vérifier :

- `typst fonts` **n'a pas listé** Fontin ni Euler Math sur la machine de
  bureau, mais la compilation les trouvait. La seule vérification fiable est
  `pdffonts copie_corrige.pdf`, qui doit afficher `Fontin-Regular`,
  `Fontin-Bold`, `EulerMath` et `DejaVuSans`.
- Sur le serveur, les polices se passent par `--font-path` (section 5). Si elles
  manquent, demande les fichiers à l'utilisateur : ne les remplace pas en
  silence par d'autres polices.
- Typst ne s'arrête pas sur une police introuvable. Il émet un avertissement
  (`unknown font family`) et utilise une police de repli. Lis donc les
  avertissements de la compilation.

Version de Typst utilisée sur la machine de bureau : 0.15.1.

## 3. Procédure de correction d'une copie

1. **Lire le sujet et le corrigé** (`sujet/`). Le barème est dans
   `sujet/bareme.json` : reprends-en les points et le détail, sans les
   recompter. Dans l'exemple de ce guide (un DS de MP) : exercice 8 points,
   problème 72 points, 80 en tout. Le sujet numérote `E1…E3` et `P1…P23` ; la fiche de correction de
   l'exemple écrit `Q1…Q23` pour le problème.
2. **Rendre la copie en images pour la lire** (dans un dossier temporaire) :
   ```
   pdftoppm -r 110 -png copies/<eleve>_ds6.pdf /tmp/lecture/p
   ```
   À 110 dpi, une page A4 fait **909 × 1286 px**. **Toutes les coordonnées
   d'annotation sont exprimées dans ces pixels** ; le gabarit les convertit
   avec `px = 841pt / 1286`.
3. **Lire chaque page** : identifie les questions traitées et note les
   ordonnées `y` (en px) du début de chaque question et des passages à
   commenter. Attention : les élèves se trompent parfois de numéro de
   question. Note selon la numérotation du sujet et annote selon l'ordre des
   pages du PDF. **Cet ordre est celui du livret** : les
   numéros imprimés tout en bas des pages, jamais les questions. Un scan en
   désordre se remet en ordre avant toute lecture (`./ordonner.sh`), un
   second livret vient après le premier (ses numéros reprennent à 2 ou 3),
   un numéro qui saute est une page absente du scan, à signaler.
4. **Noter** chaque question par rapport au barème. Les demi-points sont
   permis. Une conclusion affirmée sans preuve ne rapporte pas de points.
   **Ce que l'élève a retiré n'existe pas** : un
   passage barré, sous une grande croix, passé au blanco ou mis entre
   grandes parenthèses est ignoré — ni compté, ni pénalisé, ni commenté.
   Une question dont toute la réponse est retirée est non traitée. Seul un
   doute (est-ce bien retiré ?) se signale dans les lectures incertaines.
5. **Écrire le fichier de données** `<eleve>.typ` (voir la
   section 4.3), qui contient la fiche de notes et les annotations page par
   page.
6. **Générer le PDF** avec `corriger.sh` (section 5).
7. **Vérifier visuellement** : rends la page 1 (la fiche) et deux ou trois
   pages annotées en PNG, puis regarde-les. Vérifie que les notes ne
   débordent pas de la marge, que les badges sont en face des bonnes questions
   et que les formules s'affichent bien. Lance aussi `pdffonts`.
8. **Rendre compte à l'utilisateur** : lien vers le PDF, note brute
   (exercice / problème / total), points forts, erreurs principales, questions
   non traitées et **lectures incertaines de l'écriture** (prénom, passage
   illisible) à faire vérifier.

## 4. Les fichiers

Arborescence :

```
scripts/correction/
  correction.typ   # gabarit (commun à toutes les copies)
  corriger.sh      # rendu des pages + compilation
  ordonner.sh      # les pages du scan dans l'ordre du livret
  sujet.ts         # le sujet et le barème, lus sur la plateforme
  consigne.md      # la consigne d'une copie
  copie.sh         # une copie : Claude, puis les contrôles
  tache.ts         # toutes les copies d'un devoir
  refaire.ts       # une copie acceptée, refaite
  lancer.sh        # l'environnement du socle, puis la tâche
  polices/         # Euler Math ; Fontin (Book, BookIt, Bold) à y poser
<dossier du paquet>/
  correction.typ   # copie du gabarit, que les données importent
  <eleve>.typ      # données d'une copie (une par élève)
```

### 4.1 Gabarit `correction.typ` (à reprendre tel quel)

```typst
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
```

Fonctionnement :

- **Fiche de notes (page 1).** Elle calcule elle-même les sous-totaux et le
  total : ne les écris jamais à la main. La note de chaque question est
  colorée en vert si elle est au maximum, en rouge si elle vaut 0 et en orange
  sinon. Les nombres sont affichés avec une virgule décimale.
- **Pages du scan.** Chaque page reçoit une marge rose de 200 pt à droite.
  - `score(y, [Qk], [a/b])` place un badge rouge dans la marge, relié par un
    pointillé à l'ordonnée `y` du scan.
  - `note(y, [texte])` place un commentaire rouge dans la marge.
  - `ok(x, y)` et `ko(x, y)` placent une coche ✓ verte ou une croix ✗ rouge
    **sur** le scan, au point `(x, y)`.
  - Les badges et les notes sont empilés dans l'ordre où ils sont écrits ; un
    élément qui en chevaucherait un autre est repoussé vers le bas. Écris donc
    les annotations d'une page **par `y` croissant**. Si une page a trop de
    texte, raccourcis les notes : le texte ne doit pas sortir en bas de page
    (841 pt).
- **Images.** Le gabarit attend `p-01.jpg`, `p-02.jpg`, … dans le dossier
  passé en entrée (`sys.inputs.pages`), avec autant de zéros que le nombre de
  chiffres de `npages`. C'est le nommage de `pdftoppm`.

### 4.2 Script `corriger.sh`

`scripts/correction/corriger.sh <copie>.pdf <eleve>.typ` : rend les pages
du scan à 150 dpi en JPEG de qualité 75 (les 110 dpi ne servent qu'à la
lecture), compile avec Typst (`--root /`, les images étant dans un dossier
temporaire), et écrit `<copie>_corrige.pdf` à côté de la copie. Voir la
section 5 pour ce qu'il vérifie.

### 4.3 Fichier de données d'une copie (exemple abrégé)

```typst
#import "correction.typ": *
#show: setup

#let sheet = grade-sheet(
  [DS6 — Fiche de correction],
  [Élève : Nom Prénom — MP — 21/12/2026],
  (
    (titre: [Exercice (isotopie)], lignes: (
      ([E1], 0, 3, [Non traitée.]),
      ([E2], 1, 1, [Correct.]),
    )),
    (titre: [Problème (CCMP 2014 MP1)], lignes: (
      ([Q1], 2, 2, [Correct.]),
      ([Q2], 1.5, 3, [Les limites sont données sans justification ; l'argument du TVI est juste.]),
      ([Q22], 0, 2, [Faux : une partie d'un connexe par arcs n'est pas connexe par arcs en général.]),
    )),
  ),
  [Appréciation générale : deux à quatre phrases sur les points forts, les erreurs récurrentes et ce qu'il faut revoir.],
)

#let pages = (
  "2": (
    score(180, [Q1], [2/2]),
    ok(700, 420),
    score(485, [Q2], [1,5/3]),
    note(640, [Limites à justifier : en $0^+$, $(alpha - theta) \/ sin theta -> +infinity$.]),
    ko(720, 668),
  ),
  "18": (
    score(70, [Q22], [0/2]),
    note(90, [Construire un chemin dans $"SL"_n (CC)$, par exemple $B |-> B "diag"(1 \/ det B, 1, dots, 1)$.]),
  ),
)

#correction(sys.inputs.at("pages"), int(sys.inputs.at("npages")), sheet, pages)
```

- Chaque ligne de la fiche est `([Qk], points, barème, [commentaire])`. Mets
  **toutes** les questions du barème, y compris celles qui ne sont pas
  traitées (`0`, avec `[Non traitée.]`), sinon le total du barème est faux.
- Les clés de `pages` sont les numéros des pages **du PDF** sous forme de
  chaînes. La page 1 (la page de garde) n'a souvent aucune annotation.
- Dans le texte d'un badge, écris la note avec une virgule (`[1,5/3]`) ; dans
  la fiche, écris le nombre avec un point (`1.5`).

Pièges de syntaxe Typst rencontrés :

- Une barre oblique de division dans une formule s'écrit `\/` pour éviter
  qu'elle ne produise une fraction : `$(alpha - theta) \/ sin theta$`.
- Les opérateurs sans commande dédiée se mettent entre guillemets :
  `$"GL"_n (CC)$`, `$"SL"_n$`, `$"diag"(...)$`. `det`, `sin` et `exp`
  existent déjà.
- Laisse une espace avant les parenthèses d'un argument après un indice
  (`$J_n (mu)$`, pas `$J_n(mu)$`, qui serait lu comme un appel de fonction).
- Autres notations utiles : `tilde(N)`, `in.not`, `!=`, `norm(x)`, `|->`,
  `->`, `dots`, `infinity`, `CC`, `X^((i))` pour un exposant entre
  parenthèses.

## 5. Sur le serveur

Constaté le 22 déc. 2026 :

- **Typst 0.15.1 est sur l'hôte** (`/usr/local/bin/typst`), la même version
  que sur la machine de bureau, et `pdftoppm`, `pdfinfo`, `pdffonts` aussi.
  **Pas de Docker** : `corriger.sh` compile directement.
- **Les polices de la correction** sont dans `scripts/correction/polices/`
  : `Fontin-Book`, `Fontin-BookIt`, `Fontin-Bold` et `Euler-Math`. Fontin
  ne se redistribue pas : chaque installation la pose elle-même (`LISEZMOI.md`
  du dossier). DejaVu Sans
  vient du système. **Ne jamais passer tout le dossier Fontin** :
  `Fontin-BookSC` porte le même nom de famille, la même graisse et le même
  style que `Fontin-Book`, et Typst prend alors l'une ou l'autre — tout le
  texte sort en petites capitales.
- `corriger.sh` passe ce dossier à Typst (`--font-path`), **refuse tout
  avertissement** de la compilation, et vérifie avec `pdffonts` que
  `Fontin-Regular` et `Euler-Math` sont incorporées. Une copie refusée
  laisse en place le PDF d'avant.
- Le fichier de données importe `"correction.typ"` : il en faut une copie
  dans son dossier.

### 5.1 La tâche d'un devoir

`tache.ts` fait passer toutes les copies d'un devoir, chez tous ses
correcteurs. **Elle se lance sur demande** (lot 8) : un DS ajouté en
Espaces communs envoie un avis (adresses : console *Limits › Marked
scripts*) ; le responsable demande alors la correction, qui part de
`lancer.sh` — l'environnement du socle vu depuis la machine, puis
`tache.ts` :

```sh
export CORRECTION_ENV=<fichier d'environnement du socle>   # requis
export CORRECTION_DOCKER="sudo -n -u <compte> -- docker"   # si docker n'est pas à qui lance
scripts/correction/lancer.sh --publication=<id>             # aperçu
tmux new-session -d -s correction 'scripts/correction/lancer.sh \
  --publication=<id> --appliquer 2>&1 | tee /tmp/correction.log'
```

- **Rien ne se pose à la main** : les élèves sont ceux des classes de
  l'espace (sa matière à son niveau ; `--classes` pour d'autres), le
  dossier de travail est `<CORRECTION_DOSSIER>/<espace>/<titre>/`
  (`~/corrections` par défaut), et
  `devoir.json` s'y écrit au premier passage, d'après le barème — titre
  du devoir, parties par préfixe de question ; il se retouche à la main.
- **Sans barème dans les solutions, rien ne se corrige** : les scans
  attendent.
- Elle relit le sujet sur la plateforme (`sujet.ts`), puis les scans que
  les correcteurs ont importés dans la publication (*Importer des copies*,
  table `copies_deposees`, dossier `Copies` de la publication, déjà
  allégés). Qui a déposé un scan en est le correcteur. Elle lit et écrit
  par le compte des tâches (`TACHES_COMPTE`).
- **Un scan illisible** (`pdfinfo` échoue, tronqué par exemple) est refusé
  avant toute correction : `a-reprendre`, à redéposer.
- Chaque copie se corrige dans `<devoir>/<correcteur>/<scan>/` par
  `copie.sh`. Une copie acceptée est posée dans `Copies` :
  `<scan>_corrige.pdf`. **Un fichier par copie dans `Copies`** : le scan
  quitte `Copies` pour `Originaux/<devoir>`, hors de vue (lot 9), et le
  serveur. Une copie à refaire repart de lui : `refaire.ts`.
- Les copies pèsent sur le **budget du centre** (`quota_copies_octets`,
  console *Limits › Marked scripts*), pas sur les quotas personnels ;
  sisadmin@ y supprime celles d'un devoir.
- **Reprise sûre** : `source` garde le blob du scan corrigé. Une copie faite
  n'est pas refaite, une copie à reprendre n'est pas relancée (sauf
  `--reprendre`), un scan redéposé se corrige à nouveau et remplace la copie
  corrigée.
- **La proposition entre dans la base** (`copies_corrigees`, sur la
  publication du devoir) : chaque correcteur retrouve son paquet dans la
  publication, en Espaces communs, y reporte ses rectifications question
  par question, et en exporte son relevé (xlsx, la note seule). Une
  proposition refaite efface ses rectifications ; un élève déjà corrigé
  dans un autre scan arrête la copie.
- **Par passage, dix scans par correcteur** (`--par-correcteur`), dans
  l'ordre du dépôt, deux à la fois (`--paralleles`) ; l'aperçu dit combien
  attendent le passage suivant.
- **Un seul correcteur** (`--correcteur=<nom>`, son nom de famille, sans
  accents ni casse) : les scans des autres attendent le passage suivant.
- Sans `--appliquer`, elle dit ce qu'elle ferait.

## 6. Exemple de compte rendu à l'utilisateur

> J'ai corrigé la copie de X : **21,5 / 80** (exercice 0/8, problème 21,5/72).
> La copie corrigée est dans `copies/x_ds6_corrige.pdf`.
> Réussi : … Non traité : … Erreurs principales : … Défaut fréquent : …
> À vérifier : la lecture du prénom, un passage illisible en Q13, la
> numérotation des questions par l'élève.
> Pour corriger une note : modifier `x.typ`, puis relancer
> `scripts/correction/corriger.sh copies/x_ds6.pdf x.typ`.
