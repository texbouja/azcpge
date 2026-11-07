# 0.35 — La recherche inverse

Sadik, 11 oct. 2026 :

> J'aimerais avoir la recherche inverse entre l'éditeur Markdown et son
> aperçu. Seulement le module de la section *Éditeurs*. L'action se
> déclenche par Ctrl+clic, comme pour certains éditeurs LaTeX.

## Ce que ça donne

Dans *Éditeurs › Markdown*, un **Ctrl+clic** (⌘+clic sur Mac) sur un
endroit de l'aperçu amène le texte à la ligne qui l'a produit : elle
s'affiche au milieu de l'éditeur, sélectionnée, le curseur dessus. Au
téléphone, où l'éditeur et l'aperçu alternent, l'éditeur revient au
premier plan.

**La précision** : le bloc cliqué — un paragraphe, un titre, une liste, un
tableau, un encadré, une formule — et, dans une liste ou un tableau, la
ligne de l'élément ou de la rangée cliquée. Dans une formule, le début de
la formule.

## Ce qu'on ne fait pas

- **Pas de recherche directe** (de l'éditeur vers l'aperçu) : le Ctrl+clic
  de l'éditeur pose déjà un second curseur, et l'aperçu suit la frappe.
- **Ni *Planche*, ni la lecture d'un document publié, ni *Présentation*** :
  seulement l'aperçu de *Éditeurs › Markdown*.

## Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | retrouver la ligne | d'un bloc de l'aperçu à sa ligne dans le texte, en-tête YAML et sources de la banque comprises ; épreuves |
| 2 | le Ctrl+clic | dans l'aperçu ; l'éditeur va à la ligne ; au téléphone, il revient au premier plan |
| 3 | recette | un document avec titres, liste, tableau, encadré, formules et en-tête YAML ; poste et téléphone |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la recette au poste et au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
