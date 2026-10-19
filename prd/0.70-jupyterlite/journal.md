# Journal — 0.70

## 19 oct. 2026

**Chemin écarté — JupyterHub pour toute une classe.** Un noyau par élève,
de 150 à 300 Mo chargé de numpy, scipy, matplotlib et sympy ; 45 élèves au
même moment dépassent les 8 Go libres de la machine (6 cœurs, 11 Go). Le
calcul passe dans le navigateur (Pyodide) ; JupyterHub reste pour plus tard,
pour les professeurs ou un calcul lourd.

**Chemin écarté — injecter le Markdown par le DOM depuis Pyodide.** Dans
JupyterLite, le noyau tourne dans un Web Worker : `js.document` n'y existe
pas, et réécrire les cellules depuis Python serait défait à chaque rendu de
l'interface. Le rendu passe par une extension JupyterLab.

**Question — le nom d'hôte de JupyterLite.** Un notebook exécute du code
arbitraire ; sous `az.mpstar.ma`, il appellerait les API du socle avec la
session de qui l'ouvre. Il lui faut sa propre origine : laquelle ?

**Question — tout MathJax ?** Sadik : KaTeX ne tiendra pas tout MathJax (la
définition de commandes à argument optionnel, par exemple) ; ces fonctions
sont non prioritaires, la première priorité étant la compatibilité avec ce
que la plateforme fait déjà. Le plan est réordonné en conséquence.

**Question — un préambule KaTeX ?** Sadik s'y intéresse : des commandes
définies hors des formules, reconnues partout comme les commandes standard.
KaTeX le permet (option `macros`, une table partagée par toutes les formules
d'une page). Un chantier à part, pour toute la plateforme.

**Question — Jupyter dans le socle ?** Sadik : JupyterLite reste tel que ce
plan le pose, hors du socle ; mais un texte du socle (un tutoriel) doit
pouvoir exécuter son code sur place. Chantier 0.71, sur le même bundle
Pyodide : le lot 2 doit le servir aux deux.
