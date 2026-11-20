# 0.32.25 — Montrer les solutions

## La demande

Sadik, 20 nov. 2026 :

> Le callout [!solution] permet de plier/deplier la solution d'une question
> dans un sujet ou un exercice. Parfois je publie des travaux sans le texte
> des solutions et j'ajoute les solutions après coup. À la longue cela
> m'obligera de maintenir deux versions d'un document (avec ou sans
> solution). Peut-on ajouter une option 'Montrer les solution' à la modale
> de création/édition d'une publication. Il ne faudra pas que la version
> avec solutions parvienne au navigateur si le créateur ne l'a pas activé
> (filtrage à la volée du md servi selon l'option).

## Ce qui est livré

- **La fenêtre *Publier***, création et correction : une case *Montrer
  les solutions*, cochée par défaut. Elle est absente pour un quiz.
- **La colonne** `lms_publications.solutions` (migration 0194) : additive,
  vraie par défaut. Ce qui était publié ne change pas.
- **Le filtre** (`lib/lms/solutions.ts`, `sansLesSolutions`) : pur, ligne
  à ligne. Il retire chaque encadré `> [!solution]` (plié ou non, à toute
  profondeur de citation), avec la ligne paresseuse qui lui serait collée.
  Il laisse intacts les blocs de code clôturés et les autres encadrés.
- **Où il passe** : sur le serveur, dans les deux routes qui servent le
  texte d'un document lié — sa lecture (`…/documents/<lien>`, racine et
  pages d'un projet) et son PDF (`…/documents/<lien>/pdf`, chaque page).
  Rien de la solution ne part vers le navigateur.
- **Qui la lit quand même** (`voitLesSolutions`, `lib/lms/acces.ts`) :
  l'auteur, même sur une publication d'archive, et qui peut écrire la
  publication. La direction et un collègue en simple lecture lisent ce que
  lisent les élèves.

## Les limites

- **Les copies figées** (0.32.4) sont des pièces posées dans le dossier de
  la publication, partagé aux élèves par Stalwart, que le navigateur lit
  lui-même. Aucun filtre du socle ne peut passer sur elles. Le filtre ne
  vaut que pour les documents liés (0.32.5), qui sont aujourd'hui la règle.
- **Un PDF déjà composé** et gardé par la liseuse d'un élève reste ce qu'il
  était. Le texte, lui, est relu à chaque ouverture.
- **Seul le type `solution`** est filtré, pas un encadré ajouté par la
  direction.

## État

Livré le 20 nov. 2026.
