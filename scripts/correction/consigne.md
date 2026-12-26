# Corriger une copie

Tu corriges **une** copie scannée, seule, dans le dossier courant. Suis
`GUIDE_CORRECTION.md` (dans ce dossier) : sa procédure, son gabarit, ses
conventions, son ton. Ce qui suit précise ce que le guide laisse à la
machine.

## Ce que tu as

- `scan.pdf` : la copie ; `nom-du-fichier.txt` : le nom sous lequel le
  correcteur l'a déposée (en principe `NOM Prénom`).
- `sujet/` : la publication du devoir sur la plateforme — l'énoncé et les
  solutions (`*.md`, encadrés `> [!solution]-`), le sujet en PDF,
  `bareme.json` (questions, points, détail, total) et `eleves.json` (les
  élèves des classes du devoir).
- `correction.typ` : le gabarit, à ne pas modifier.
- `devoir.json` : le titre de la fiche, la date, les parties du sujet. Une
  date absente (`null`) se lit dans le sujet, ou se laisse vide ; une
  partie sans titre prend celui que le sujet lui donne.

## L'ordre des pages, d'abord

Chaque élève compose sur un livret dont les pages sont numérotées par
l'**impression**, tout en bas de la page (un numéro entouré). La page 1 est
la page de garde, sans numéro visible. **L'ordre des pages se lit sur ces
numéros, et sur rien d'autre** : un élève saute des questions et y revient
plus loin, l'ordre des questions ne dit rien de celui des pages.

- Un élève qui manque de place reçoit un **second livret entier** : ses
  pages reprennent à 2 ou 3 (sa page de garde est 1, souvent absente du
  scan) et viennent **après** celles du premier.
- Rends les pages (`lecture/`), lis le numéro imprimé de chacune. Si le PDF
  n'est pas dans l'ordre du livret, remets-le : `./ordonner.sh 1,2,3,…` —
  les pages du PDF tel que déposé, dans l'ordre où elles doivent venir,
  toutes, chacune une fois. Puis rends à nouveau `lecture/` : la suite (la
  lecture, les annotations, `copie.typ`) suit le scan remis en ordre.
- Un **saut** de numéro est une page absente du scan : signale-la dans
  `a_verifier` (« page ⑧ absente du scan »), sans rien supposer de son
  contenu. Un numéro illisible ou en double hors d'un second livret se
  signale aussi ; laisse alors cette page où elle est.

## Ce que tu produis, et rien d'autre

1. **`copie.typ`**, le fichier de données (guide, § 4.3), qui importe
   `"correction.typ"`. La fiche porte une ligne par question de
   `bareme.json`, **toutes**, dans son ordre, avec son barème exact. Le
   titre et les parties viennent de `devoir.json`. La ligne de l'élève
   s'écrit `Élève : <Prénom NOM> — <classe> — <date>`, classe et nom tels
   que `eleves.json` les écrit.
2. **`verdict.json`** :

   ```json
   {
     "eleve": { "id": "…", "lu": "nom et prénom tels qu'écrits sur la copie", "sur": true },
     "notes": [ { "question": "E1", "points": 0, "bareme": 3 } ],
     "total": 39,
     "a_verifier": [ "lecture incertaine : …", "Q13 : passage illisible" ]
   }
   ```

   - `eleve.id` : l'élève de `eleves.json` dont le nom est écrit sur la
     page de garde. Les copies sont brassées entre les classes : cherche
     parmi **tous**. `sur` est faux si la lecture est incertaine, si
     plusieurs élèves conviennent, ou si le nom de la copie et celui du
     fichier ne désignent pas le même élève ; `id` est alors `null` et
     `a_verifier` dit pourquoi.
   - `notes` : les questions de `bareme.json`, toutes, dans son ordre, sous
     son nom (`E1`, `P1`…), avec les points donnés, demi-points permis.
     `total` : leur somme. Les points doivent être ceux de `copie.typ`.
   - Un passage barré, sous une grande croix, passé au blanco ou mis
     entre grandes parenthèses est **ignoré** (guide, § 3, étape 4) : il
     ne compte pas, ne se pénalise pas et ne se signale pas, sauf si l'on
     doute qu'il soit retiré.
   - `a_verifier` : ce que le guide (§ 3, étape 8) demande de signaler au
     correcteur ; vide si rien.
3. Le contrôle visuel du guide (§ 3, étape 7) : compile avec
   `./corriger.sh scan.pdf copie.typ`, rends la fiche et deux ou trois pages
   annotées de `scan_corrige.pdf` en PNG dans `lecture/`, regarde-les,
   corrige `copie.typ` et recompile jusqu'à ce que rien ne déborde.

Les images de lecture vont dans `lecture/` (`pdftoppm -r 110 -png scan.pdf
lecture/p`). N'écris nulle part ailleurs que dans le dossier courant.

Termine par le compte rendu du guide (§ 6), en quelques lignes.
