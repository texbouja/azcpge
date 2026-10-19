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
pouvoir exécuter son code sur place. Chantier 0.70.1, sur le même bundle
Pyodide : le lot 2 doit le servir aux deux.

**Réponse — le nom d'hôte** : `py.mpstar.ma` (Sadik, 19 oct.) ; il pointe
déjà sur la machine.

**Contradiction** : le plan (§ 2.2) faisait passer les formules par
`@vscode/markdown-it-katex`, dans l'analyseur Markdown. JupyterLab 4.6 les
retire du texte avant l'analyseur et les compose ensuite dans le DOM
(`renderMarkdown`, `@jupyterlab/rendermime`) : KaTeX entre comme
`ILatexTypesetter`. Plan corrigé. L'avantage : un seul moteur pour toute
l'application, donc une seule table `macros` — le partage des `\newcommand`
entre cellules vient de lui-même.

**Contradiction** : nos encadrés se marquent par `data-callout` ; une cellule
Markdown de JupyterLab n'est jamais approuvée, et son nettoyeur retire tout
attribut `data-*`, sans API pour en permettre d'autres. Dans l'extension, les
encadrés se marqueront par des classes.

**Contradiction** : la chaîne de construction n'est plus
`@jupyterlab/builder` (resté à 4.5.x) mais `@jupyter/builder` 1.2.3.

**Chemin écarté — servir un sous-ensemble de Pyodide** (le cœur et les 26
paquets de numpy, scipy, matplotlib, sympy). La doc de Pyodide 314 ne décrit
aucune façon de réduire `pyodide-lock.json` ; un verrou qui annonce des
paquets absents échouerait au premier `import` d'un autre. La distribution
complète tient sur le disque, et le navigateur ne charge que ce qu'il
importe.

**Question — jusqu'où intervenir dans JupyterLite ?** Sadik, au début du
lot 2 : le moins possible, pour qu'une mise à jour se pose sans rien
réadapter ; un habillage CSS conforme à la plateforme, par configuration ou
au pire par injection. Le Markdown à nous, le préambule, les encadrés vont
au socle (0.70.1), où seul le code Python s'exécute hors du socle.

**Chemin écarté — l'extension JupyterLab** (analyseur Markdown, moteur de
formules KaTeX, thème). Elle remplace deux greffons du cœur et contourne
son nettoyeur (relevé § 4) : chaque mise à jour de JupyterLab serait à
réadapter. Les lots 3 à 6 du plan sont remplacés par l'habillage.

**Renumérotation** : le chantier des cellules de code, ouvert sous `0.71`,
devient `0.70.1` (Sadik le nomme ainsi : une suite directe de 0.70). Il
n'était ni publié ni cité hors de ce chantier.
