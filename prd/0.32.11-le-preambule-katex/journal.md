# Journal — 0.32.11

## 19 oct. 2026

**Chemin écarté** : déplier les commandes du préambule dans le texte, côté
serveur, avant Typst. mitex 0.2.7 lit un `\newcommand` posé en tête de la
formule (arguments compris, et `\L` redéfini) : le préambule lui est donné
tel qu'à KaTeX, sans second analyseur à tenir.

**Chemin écarté** : faire lire le préambule par `composer()`. Il sert aussi
aux bulletins et aux scans, qui n'ont pas de formule ; les sources le
reçoivent en argument, comme leurs autres données.

## 9 nov. 2026

**Contradiction — un raccourci vers une commande à argument était refusé.**
Sadik, au téléphone : `\opn` → `\operatorname` tombait en erreur (« Unexpected
end of input in a macro argument ») et bloquait *Enregistrer*. L'essai
comptait les arguments sur les seuls `#1…#9` de la définition ; il en ajoute
désormais quand KaTeX en attend, jusqu'à trois (`essayer`). `\x` →
`\frac{1}`, que l'ancien test refusait, est du même genre : accepté.

**La disposition** : au téléphone, la corbeille restait seule sur sa ligne.
Une grille : nom, définition, corbeille ; le rendu dessous (dans sa colonne
au large), l'erreur sur la ligne qui la porte.
