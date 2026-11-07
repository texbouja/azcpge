# 0.39 — Les témoignages

Sadik, 17 oct. 2026 :

> Un nouvel écran dans le *Mur du centre* : **Témoignages**. Son rôle est
> de recueillir les témoignages des élèves ayant passé les concours des
> années précédentes, surtout les épreuves orales. Le recueil rédigé par
> les élèves de la session 2026 (`xens-temoignages_2026.pdf`) en est la
> première matière : une retranscription des épreuves de maths (celles de
> physique ont des schémas, ce qui complique la tâche).
>
> - Une quarantaine de pages rien que pour les maths : trop pour un seul
>   écran, avec autant de formules.
> - Une organisation pratique, consultable selon des critères que l'élève
>   fixe : concours, chapitre du programme officiel.
> - La retranscription en Markdown ; les étiquettes peuvent servir à
>   classer les exercices par chapitre, et donc à filtrer.
> - Une carte par planche : la carte ne montre que l'énoncé, les
>   témoignages se déplient, dans des encadrés par exemple.
> - Peut-être un fichier Markdown par exercice et ses témoignages, l'écran
>   faisant l'agrégation selon les filtres.

## 1. Ce que contient le recueil (relevé du 17 oct.)

78 pages, écrites en LaTeX par les élèves de la session 2026, sous la
direction d'un ancien du centre. Pour les maths, **39 planches d'oral** :

| Concours | Épreuve | Planches |
|---|---|---|
| ENS (Ulm, Lyon, Saclay, Rennes) | Maths ULSR | 5 |
| ENS Lyon | Maths L | 5 |
| ENS Saclay, Rennes | Maths SR | 6 |
| ENS Ulm | Maths U | 1 |
| X | Maths X | 22 |

S'y ajoutent une planche d'ADS de maths (analyse de documents
scientifiques, à l'X) et trois sujets d'écrit (Maths A, B, C).

Chaque planche suit la même forme : **l'énoncé**, puis un ou plusieurs
**témoignages** — la note obtenue, le déroulement, parfois des conseils.
Les témoignages ne sont pas signés ; les contributeurs sont nommés à la
fin, dans les crédits, avec l'adresse personnelle de l'auteur.

## 2. Une planche, un fichier

Une planche est **un fichier Markdown** : son en-tête dit ce qui sert à
filtrer, son texte est l'énoncé, puis ses témoignages, chacun dans un
encadré **replié**.

```markdown
---
session: 2026
concours: X
epreuve: Maths X
numero: 4
chapitres:
  - Réduction des endomorphismes et des matrices carrées
  - Polynômes et fractions rationnelles
---

Soit $A \in \mathcal{M}_n(\mathbb{C})$ telle que …

1. Montrer que …
2. En déduire …

> [!temoignage]- 15,7/20
> **Déroulement.** L'examinateur m'a d'abord demandé …
>
> **Conseils.** Poser clairement ses hypothèses …
```

- **Les chapitres sont ceux des deux programmes officiels de maths**
  (MPSI, MP : 29 chapitres, les titres de leurs parties), écrits tels
  quels : un filtre ne peut pas manquer une planche pour une faute de
  frappe. Une planche peut en toucher plusieurs.
- **Le témoignage est un encadré d'un type à lui** (`temoignage`, comme
  ceux de 0.32.2) : replié, et son titre montre la note.
- Une planche **reçoit d'autres témoignages** les années suivantes : un
  encadré de plus, dans le même fichier.

## 3. La section et ses années

Sadik, 17 oct. : *Témoignages* est **une section**, non un écran, qui
contient les années — 2026 d'abord, les suivantes à mesure. Elle rompt la
charte (une section par grand usage, des écrans dedans) ; Sadik le sait,
et la juge plus pratique à l'usage.

- **Dans la barre** : la section *Témoignages* se place juste sous le
  *Mur du centre* ; ses entrées sont les années, la plus récente en tête.
  Une année apparaît dès que son dossier existe — rien à ajouter au code.
- **L'écran d'une année s'ouvre sur l'avant-propos du recueil**, tel que
  ses auteurs l'ont écrit, puis les noms des contributeurs (sans leurs
  adresses), et un bouton **Entrer**.
- **Entrer** mène aux planches de l'année :
  - **une carte par planche** : l'épreuve, ses chapitres, puis l'énoncé,
    formules rendues ; en pied, le nombre de témoignages et leurs notes ;
    un clic les déplie en place ;
  - **des filtres cumulables** en tête : le concours, l'épreuve, le
    chapitre ; et une recherche dans le texte (énoncés et témoignages). Un
    clic sur le chapitre d'une carte filtre sur lui, comme les étiquettes
    du blog ;
  - **peu de cartes à la fois** : les formules ne se rendent qu'à mesure
    qu'on fait défiler — quarante énoncés chargés de formules d'un coup
    ralentiraient l'écran, surtout au téléphone ;
  - la mesure de lecture (72 caractères) tient dans la carte.
- **Une année, un dossier** : `avant-propos.md` (l'avant-propos et les
  contributeurs, son en-tête nommant le recueil), puis une planche par
  fichier.

## 4. La retranscription

Les maths seules, comme demandé : les 39 planches d'oral, la planche
d'ADS. Le texte sort mal du PDF (les formules y perdent leur structure) :
elle se fait **depuis l'image de chaque page**, en LaTeX, comme le
cahier et les planches de colle. Les témoignages sont repris **tels que
les élèves les ont écrits**, fautes de frappe évidentes seules corrigées.
L'adresse personnelle de l'auteur n'est pas reprise.

Les chapitres de chaque planche sont **proposés par l'agent**, et relus
par un professeur de maths : c'est un jugement de métier.

## 5. Les décisions (Sadik, 17 oct.)

- **Le format** des cinq planches du lot 1 convient. **Les énoncés sans
  témoignage sont inclus**, pour leur valeur d'exercices d'oral — sans
  encadré de témoignage.
- **Dans *Files***, comme les programmes officiels (0.38) : le dépôt
  (`data/temoignages/<année>/`) reste la source ; une tâche du socle en
  pose une copie au Drive du centre (`Témoignages/<année>/`), partagée en
  lecture à tous ; l'écran lit la source directement.
- **Les ajouts passent par l'agent** : un processus de développement,
  comme le reste de la plateforme. Ni formulaire, ni écriture des
  professeurs.
- **Les écrits** (Maths A, B, C) **n'en sont pas** : ils auront leur écran.

## 6. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — le format, sur cinq planches | fait : l'avant-propos de 2026, les cinq planches ULSR |
| 2 — la retranscription complète | les 34 autres planches d'oral de maths et l'ADS |
| 3 — la section et ses années | l'entrée de la barre, l'avant-propos et *Entrer* ; les cartes, l'énoncé rendu, les témoignages repliés, l'encadré `temoignage` |
| 4 — les filtres et la recherche | concours, épreuve, chapitre ; le texte |
| 5 — la copie dans *Files* | la tâche du socle, comme `programmes-dans-fichiers` |
| 6 — la recette | au téléphone d'abord ; avec un élève et un professeur |
| 7 — le recueil 2025 | la retranscription LaTeX de Sadik : énoncés et témoignages, sans les corrigés ; l'avant-propos du PDF original (Sadik, 17 oct.) |

## État — 17 oct. 2026

Les lots 1 à 5 sont en ligne. *Témoignages* est une section du LMS, sous le
*Mur du centre*, avec l'entrée 2026 : l'avant-propos et ses contributeurs,
*Entrer*, puis les 40 planches de maths, leurs 33 témoignages repliés, les
filtres (concours, épreuve, chapitre) et la recherche. La copie de *Files*
est posée (`Témoignages/2026/`, 41 fichiers), et se tient à jour chaque nuit
à 4 h 15.

Reste le lot 6, la recette : au téléphone d'abord, avec un élève et un
professeur ; et la relecture des chapitres par un professeur de maths.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la recette au téléphone, avec un élève et un professeur ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
