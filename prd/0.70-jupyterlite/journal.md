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

**Contradiction** : le plan tenait que fermer PyPI suffisait, Pyodide portant
numpy, scipy, matplotlib et sympy. Le noyau installe pourtant au démarrage
`pyodide-kernel`, qui demande `comm` — absent de Pyodide 314.0.6, et pris
d'ordinaire sur PyPI. PyPI fermé, le noyau ne démarrait pas, sans un mot à
l'écran. La roue de `comm` 0.2.3 (sans dépendance) est recopiée dans le site
à la construction, épinglée par son empreinte.

**Relevé** (lot 2, image d'essai sur 127.0.0.1, Chromium sans tête, toute
requête hors de 127.0.0.1 refusée et notée) : REPL — sympy
(`integrate(sin(x)**2, x)`), numpy, `scipy.special.gamma`, une figure
matplotlib, `crossOriginIsolated` vrai, en 19 s depuis un cache vide ;
*Lab*, *Tree*, *Notebook* : un notebook neuf, une intégrale sympy rendue par
MathJax. Aucune requête vers l'extérieur ; aucune violation de la politique
de contenu. Deux pièges en chemin, corrigés dans `jupyterlite/` : nginx sert
les `.mjs` en `application/octet-stream` (le worker de Pyodide s'arrêtait en
silence), et `ADD` d'une URL pose le fichier en 0600 (403).

**Relevé** (lot 2, en ligne, après la pose de l'hôte par Sadik) :
`https://py.mpstar.ma` — HTTP/2, COOP, COEP et politique de contenu servis ;
la même épreuve au bloqueur (toute requête hors de `py.mpstar.ma` refusée) :
sympy, numpy, scipy, une figure, `crossOriginIsolated` vrai, en 23 s ;
aucune requête vers l'extérieur.

**Contradiction** (lot 3) : le plan réglait les polices par configuration
(`overrides` de `@jupyterlab/apputils-extension:themes`). Le gestionnaire de
thèmes de JupyterLab 4.6.4 ne lit ce réglage que dans les réglages de
l'utilisateur (`settings.user`), jamais dans les valeurs par défaut que le
site fixe (`settingsOverrides`) : sans effet. Les polices passent par la
feuille injectée, avec les couleurs ; la configuration ne garde que
`adaptive-theme`, qui, lui, s'applique.

**Chemin écarté — l'entrée du site par `appUrl`** (`./tree` au lieu de
`./lab`). La REPL n'a pas d'`appUrl` à elle et hérite de celui de la racine.
La racine redirige vers `/tree/` dans le nginx du conteneur.

**Relevé** (lot 3, image d'essai, Chromium sans tête, bloqueur actif) :
la feuille injectée dans chaque page ; *Notebook*, un calcul sympy et une
cellule Markdown, en clair et en sombre (schéma du système émulé), au bureau
et à 390 px — Fira Sans pour le texte, Fira Code pour le code, nos couleurs ;
à 390 px, l'interface *Notebook* tient, la liste des fichiers aussi ; *Lab*,
non (le navigateur de fichiers ouvert occupe la largeur) : d'où l'entrée par
`/tree/`. Aucune requête vers l'extérieur. Le clair ou le sombre suit le
système, non le choix fait dans la plateforme, quand ils diffèrent.

**Contradiction** (après le lot 3) : Sadik ne voit pas l'habillage sur son
téléphone, qui avait ouvert le site avant lui. Les fichiers du site sortent
de la construction datés de 1985, sans consigne de cache : le navigateur
tient une page vieille de quarante ans pour fraîche pendant des années
(fraîcheur heuristique) et ne la redemande pas. Correctif : les fichiers
datés de la construction, `Cache-Control: no-cache` partout (une copie se
revalide, 304 si elle est à jour). Une page déjà gardée ainsi ne se reprend
pas depuis le serveur : les données du site s'effacent une fois dans le
navigateur.
