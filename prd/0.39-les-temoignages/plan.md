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

## 3. L'écran

*Mur du centre* › **Témoignages**, en lecture pour tous, élèves et
professeurs.

- **Une carte par planche** : l'épreuve, la session, ses chapitres, puis
  l'énoncé, formules rendues. En pied, le nombre de témoignages et leurs
  notes ; un clic les déplie en place.
- **Des filtres cumulables** en tête : la session, le concours, l'épreuve,
  le chapitre ; et une recherche dans le texte (énoncés et témoignages).
  Un clic sur le chapitre d'une carte filtre sur lui, comme les
  étiquettes du blog.
- **Peu de cartes à la fois** : les formules ne se rendent qu'à mesure
  qu'on fait défiler — quarante énoncés chargés de formules d'un coup
  ralentiraient l'écran, surtout au téléphone.
- La mesure de lecture (72 caractères) tient dans la carte.

## 4. La retranscription

Les maths seules, comme demandé : les 39 planches d'oral, la planche
d'ADS. Le texte sort mal du PDF (les formules y perdent leur structure) :
elle se fait **depuis l'image de chaque page**, en LaTeX, comme le
cahier et les planches de colle. Les témoignages sont repris **tels que
les élèves les ont écrits**, fautes de frappe évidentes seules corrigées.
L'adresse personnelle de l'auteur n'est pas reprise.

Les chapitres de chaque planche sont **proposés par l'agent**, et relus
par un professeur de maths : c'est un jugement de métier.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — le format, sur cinq planches | cinq planches retranscrites, en Markdown, avec leurs chapitres ; Sadik juge le format avant la suite |
| 2 — la retranscription complète | les 39 planches d'oral et l'ADS |
| 3 — l'écran | les cartes, l'énoncé rendu, les témoignages repliés, l'encadré `temoignage` |
| 4 — les filtres et la recherche | session, concours, épreuve, chapitre ; le texte |
| 5 — la recette | au téléphone d'abord ; avec un élève et un professeur |

## 6. À trancher

1. **Où vivent les fichiers.** Deux voies :
   - **dans *Files*, au Drive du centre** (un dossier *Témoignages*, une
     planche par fichier) : un professeur ajoute ou corrige une planche
     dans l'*Éditeur*, sans attendre l'agent ; l'écran lit le dossier ;
   - **dans le dépôt**, comme les programmes officiels (0.38) : relu à
     chaque changement, mais chaque ajout passe par l'agent.

   L'agent conseille *Files* : le recueil grandira chaque année.
2. **Qui ajoute les témoignages à venir.** Les professeurs, par l'*Éditeur*
   — ou aussi les élèves, par un formulaire relu avant publication (un
   chantier à part).
3. **Les écrits** (Maths A, B, C) : repris, ou l'écran s'en tient aux
   oraux ?
4. **Les crédits** : une carte à part, en fin d'écran, nommant l'auteur et
   les contributeurs, sans leurs adresses ?
