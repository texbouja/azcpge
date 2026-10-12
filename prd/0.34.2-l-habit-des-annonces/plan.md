# 0.34.2 — L'habit des annonces

Sadik, 13 oct. 2026 :

> Le style des annonces : le titre est mieux mis en valeur en en-tête de la
> carte et en caractère plus grand, l'auteur de l'annonce et le public cible
> en sous-titre. Le corps de l'annonce se fait à travers une version
> embarquée de l'éditeur, comme celle de *Planche* des colles.

## 1. La carte

- **En tête, le titre**, plus grand ; à sa droite, *Retirer* pour l'auteur.
- **En sous-titre**, sur une ligne qui se replie au téléphone : l'auteur,
  le public (`MPSI 1 · MP 2 · 3 professeurs`), l'heure — des données.
- **Le corps** se rend comme l'aperçu des éditeurs (`rendreMarkdown`,
  par `PlancheHtml`) : formules, encadrés, tableaux, titres. Une annonce
  n'a pas de dépôt : une inclusion `![[…]]` se lit par son nom.

## 2. L'éditeur

Le champ *Message* de *Nouvelle annonce* et celui de l'annonce d'un cours
deviennent l'**éditeur Markdown de *Planche*** (`EditeurMarkdown`) : sa
barre d'outils, la coloration, les formules, les encadrés. La colonne
garde le Markdown écrit, comme avant.

**Le Markdown seul, pas le texte riche** que *Planche* propose aussi : le
texte riche se garde en JSON de l'éditeur, et l'annonce n'a qu'une colonne
de texte, que le courrier reprend tel quel.

## 3. Tout d'un coup

Sadik, 13 oct. : une case *Toutes les classes* et une case *Tous les
enseignants*, en tête de chaque liste de *Nouvelle annonce*. Elle coche
tous les groupes et leurs personnes ; décochée, elle vide la liste.
Chaque classe ainsi cochée en entier est retenue comme classe (0.34 § 2).

## 4. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la carte | le titre en tête, le sous-titre, le corps rendu ; poste et téléphone |
| 2 | l'éditeur | dans *Nouvelle annonce* et l'annonce d'un cours ; poste et téléphone |
| 3 | tout d'un coup | *Toutes les classes*, *Tous les enseignants* ; poste et téléphone |

## 5. Recette (13 oct.)

En ligne, compte de recette de la scolarité, une annonce d'essai écrite en
base (public : la classe DÉMO, aucun courrier), 390 px et 1280 px : le
titre en tête, l'auteur → le public et l'heure en sous-titre, le corps
rendu (gras, encadré, tableau, formules) ; la modale, l'éditeur et sa
barre ; *Toutes les classes* et *Tous les enseignants* cochent 250 cases,
décocher la première en rend 194 ; rien ne déborde. Au téléphone, la
liste des professeurs débordait de la modale (le `fieldset`) : corrigé,
revu. L'annonce d'essai, le mot de passe et les sessions de la recette
retirés.
