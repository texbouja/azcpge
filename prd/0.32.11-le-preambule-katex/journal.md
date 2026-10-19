# Journal — 0.32.11

## 19 oct. 2026

**Chemin écarté** : déplier les commandes du préambule dans le texte, côté
serveur, avant Typst. mitex 0.2.7 lit un `\newcommand` posé en tête de la
formule (arguments compris, et `\L` redéfini) : le préambule lui est donné
tel qu'à KaTeX, sans second analyseur à tenir.

**Chemin écarté** : faire lire le préambule par `composer()`. Il sert aussi
aux bulletins et aux scans, qui n'ont pas de formule ; les sources le
reçoivent en argument, comme leurs autres données.
