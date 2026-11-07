# 0.32.12 — La taille d'une image

Sadik, 25 oct. 2026 : « Oui STP. Syntaxe Obsidian. » — après la question :
l'inclusion des images gère-t-elle une option de taille ?

## 1. Ce qui est

`![[figure.png]]` refuse le `|` : `![[figure.png|300]]` s'affiche en texte
brut, ne se joint pas, ne se compose pas au PDF. L'image Markdown
`![…](…)` n'a pas de taille.

## 2. Ce qu'on fait

La syntaxe d'Obsidian, sur toute inclusion d'une image ou d'une page de
PDF :

- `![[figure.png|300]]` — 300 px de large, la hauteur suit ;
- `![[figure.png|300x200]]` — largeur et hauteur ;
- `![[sujet.pdf#2|400]]` — une page, à cette largeur.

Ce qui suit le `|` et n'est pas une taille (un alias d'Obsidian) s'ignore.
Une image plus large que la colonne y est ramenée, au téléphone compris.

Partout où une inclusion se lit : le rendu à l'écran (articles, annonces,
documents, planches), l'éditeur riche (qui la garde à l'enregistrement),
le compte des fichiers appelés, la copie depuis la banque, le PDF (Typst :
1 px = 0,75 pt).

## 3. Les lots

| lot | |
| --- | --- |
| 1 | la lecture commune ; l'écran ; l'éditeur ; le PDF ; bascule |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la recette sur téléphone, sur un premier texte qui porte une taille ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
