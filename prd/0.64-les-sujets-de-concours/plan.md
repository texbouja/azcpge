# 0.64 — Les sujets de concours

Sadik, 18 oct. 2026 :

> On ajoute une section au mur : *Sujets de concours*. Comme pour
> Témoignages, un écran par matière, pour l'instant juste *Mathématiques*.
> sisadmin@ est le seul à pouvoir y publier parce qu'il doit assurer la
> conformité à une charte. Contrairement aux autres types de publications
> sur la plateforme, les formats ne s'excluent pas : une publication peut se
> baser sur du Markdown rendu à l'écran ou sur des PDF préconçus, les deux à
> la fois quand ils sont disponibles.
>
> La carte d'un sujet présente : concours, filière, session et épreuve ; le
> nom du rédacteur des solutions et le lien vers son adresse du centre ; les
> liens vers les fichiers, avec un *Sur site* si un Markdown est
> disponible ; les étiquettes des chapitres abordés.
>
> Le modèle, et la première application : `/home/ubuntu/annales2026`, le
> livret des épreuves 2026 (X-ENS, CCMP), écrit avec cpgekit
> (`github.com/texbouja/cpgekit`). Chaque question y est suivie de sa
> solution. Le gros du travail : convertir les commandes du mode
> mathématique en commandes LaTeX de base, pour KaTeX.

## 1. Le sujet vit dans Files

Comme les témoignages depuis 0.62, Files est la seule source : l'écran lit
et rend à la volée, rien n'est dans le dépôt.

```
Sujets de concours/              racine:SujetsDeConcours
  Mathématiques/                 une matière : un écran
    X-ENS 2026 — Maths A/        un sujet : un dossier
      Sujet.md                   sa fiche (l'en-tête) et, s'il y en a, son texte
      Énoncé.pdf                 tout PDF du dossier est un lien de la carte
      Corrigé.pdf
```

**Un sujet est un dossier qui porte un `Sujet.md`.** Son en-tête est la
fiche ; son corps, s'il n'est pas vide, est le texte rendu *Sur site*. Les
PDF du dossier sont les autres liens, sous leur nom. Les deux se cumulent :
un sujet peut n'avoir que des PDF (un `Sujet.md` réduit à l'en-tête), que du
Markdown, ou les deux.

```yaml
concours: X-ENS
filiere: MP
session: 2026
epreuve: Maths A
titre: Hausdorffien d'une matrice complexe
redacteur: boujaida.sadik@mpstar.ma
chapitres:
  - Réduction des endomorphismes et des matrices carrées
```

`redacteur` est une adresse du centre ; le nom se lit dans l'annuaire, et
le lien ouvre l'écriture d'un message. `chapitres` porte les titres des
programmes officiels, mot pour mot, comme les témoignages.

**Publier, c'est écrire dans le dossier** : la racine est partagée en
lecture aux promotions, aux professeurs et à la direction, et en écriture à
sisadmin@ seul. La conformité à la charte est son affaire, et rien ne
paraît qu'il n'ait posé.

## 2. L'écran

Section *Sujets de concours* du Mur, une entrée par matière (dossier de la
racine qui porte au moins un sujet). `/mur/sujets/<matière>` : les cartes,
la recherche, le filtre (concours, filière, session, chapitre).
`/mur/sujets/<matière>/<nœud>` : le texte *Sur site*, dans la visionneuse
(son sommaire, ses encadrés). Un PDF s'ouvre dans la liseuse (0.37).

## 3. Le Markdown d'un sujet

Ce que la visionneuse sait rendre, rien de plus :

- les parties : `## Partie A — Préliminaires`, sous-parties `###` ;
- une question : son numéro en gras, tel que le sujet le compose (`**3.**`,
  `**II.2.b**`) ;
- sa solution : un encadré `> [!solution]-` replié, juste après ;
- les théorèmes, remarques, compléments : les encadrés du centre ;
- les formules : LaTeX de base, celui de KaTeX.

## 4. La conversion

Un outil du dépôt (`scripts/cpgekit-vers-markdown.ts`) lit un sujet
cpgekit et écrit son `Sujet.md`. Il n'est pas un compilateur LaTeX : il
connaît les commandes que les sujets emploient, et rien d'autre ; une
commande inconnue s'arrête et se signale.

- **La structure** : `\devoir`, `{epreuve}`/`{probleme}`/`{exercice}`,
  `\parti`/`\partii` (et `\w…`), `\xques`/`\zques`, `{solution}`,
  `{solution*}`, `\xit`/`\exit`, `{xtheo}`, `{mini}`, les numérotations
  de `\cpgesetlabel`.
- **Les formules centrées** `\<…\>` et leurs commutateurs (`\lt`, `\rt`,
  `\al`, `\fr`, `\r`, `\t`, `\n\lb`).
- **Les commandes du mode mathématique** de cpgemath : les délimiteurs
  (`\XDeclareDelimiters` : `\nm`, `\sprod`, `\icc`…), les opérateurs
  (`\XDeclareBigOperator`), les symboles, les acronymes — chacune traduite
  en LaTeX de base, d'après sa définition dans le kit, et ses réglages par
  sujet (`\cpgesetupmath`).
- **Les renvois** (`\poorref`, `\xeqref`) : le numéro, en clair.

Le kit lu est celui de GitHub ; le livret a été compilé avec une copie
locale de Sadik. Une divergence se consigne au journal.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la racine | la tâche qui pose `Sujets de concours/` et ses matières dans Files, et tient son partage ; elle bat chaque nuit |
| 2 — la lecture | les sujets lus dans Files (pur : la fiche, les fichiers) ; les routes |
| 3 — l'écran | la section, les cartes, le filtre, *Sur site*, la liseuse |
| 4 — le convertisseur | la structure (parties, questions, solutions, listes, encadrés, formules centrées) et les commandes de cpgemath, traduites d'après le kit ; le relevé de ce qui manque, à zéro |
| 5 — poser dans Files | la tâche qui écrit un fichier sous la racine des sujets, en lecture seule à blanc |
| 6 — les annales 2026 | les quatre sujets du livret convertis, relus, posés avec leurs PDF |
| 7 — les devoirs d'avant cpgekit | l'ancien dialecte de cpgedev (`{enonce}{cen…}`, `\partie(…)`, `\souspartie(…)`, `\mini(…)`, `\formule`, `{xmath}`, le code) ; le corrigé à part (`--corrige`), chaque `\xsol` sous sa question ; `\endinput` arrête la lecture |
