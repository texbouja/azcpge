# 0.22.15 — Les deux éditeurs de la planche

Sadik, 6 nov. 2026 : « L'exclusion mutuelle entre Tiptap et CodeMirror
[dans la fenêtre d'édition des planches de colle] n'a plus lieu d'être. J'avais
fait ce choix car le passage entre les deux ajoutait des caractères de
formatage à chaque bascule. Le problème ne se produit plus dans les autres
éditeurs. […] remettre la possibilité de changer d'éditeur sans perdre ce
qui est saisi. »

## Ce qui change

Dans une planche, passer de *Texte* à *Markdown* et retour **garde ce qui
est écrit** : le texte se convertit, comme dans le programme de colle et le
cahier de textes. On ne prévient que si l'éditeur de texte doit récrire
une partie du Markdown — une formule centrée écrite sur une ligne revient
sur trois, par exemple.

Après le premier passage, le texte ne bouge plus, quel que soit le nombre
d'allers-retours : plus aucun caractère ne s'ajoute.

## État — livré le 6 nov. 2026

Livré. Éprouvé sur une planche type (titre, formules en ligne et centrée,
inclusion d'une page de PDF, liste numérotée, encadré d'indication) : six
allers-retours, le même texte après le premier.
