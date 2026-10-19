# 0.70 — JupyterLite

Sadik, 19 oct. 2026 :

> Ouvre un chantier pour JupyterLite.
> - numpy, scipy et matplotlib sont explicitement cités, pas sympy :
>   assure-toi qu'il soit présent dans le bundle initial.
> - une extension JupyterLab qui ajoute le support de nos callouts, nos
>   wikilinks et soit compatible avec nos réglages KaTeX. La portabilité
>   sortante n'est pas un but, car les notebooks resteront largement
>   lisibles. La portabilité entrante (depuis Jupyter ou JupyterLab vanilla)
>   doit par contre être sans faille.
> - au niveau CSS, chercher un moyen d'injecter notre gestion des thèmes dans
>   les notebooks. Si disponible dans JupyterLite, passer par Tailwind.

Et la veille (18 oct.) : un environnement Python de calcul numérique et formel
pour les classes préparatoires, « un docker en dehors du socle, à l'image
d'Overleaf ».

## 1. Le choix, et pourquoi

**JupyterLite** : JupyterLab compilé en fichiers statiques, et un noyau
Python qui tourne **dans le navigateur de l'élève** (Pyodide, WebAssembly).

La machine a 6 cœurs et 11 Go de mémoire, dont 8 libres ; un noyau Jupyter
chargé de numpy, scipy, matplotlib et sympy tient de 150 à 300 Mo. Une
classe de 45 au même moment ne tiendrait pas côté serveur (JupyterHub) ; côté
navigateur, le serveur ne sert que des fichiers. Le format reste `.ipynb`.

Écartés : JupyterHub (la charge, cf. ci-dessus ; à garder pour les
professeurs ou un calcul lourd, plus tard) ; SageMath (image de plusieurs Go,
hors programme) ; Basthon (plus simple, mais un format et un écosystème plus
étroits).

## 2. Ce que le chantier doit tenir

### 2.1 Le bundle

- **numpy, scipy, matplotlib, sympy** présents **dès le premier
  chargement**, servis par le conteneur — sympy compris, avec sa dépendance
  (mpmath). `import sympy` ne doit ni attendre un `%pip install`, ni
  télécharger quoi que ce soit hors du serveur.
- **Un seul bundle Pyodide pour la plateforme** : les cellules de code du
  socle (0.71) chargent le même. D'où il sert (ce conteneur, ou le socle) se
  tranche avec 0.71 ; il doit en tout cas pouvoir servir aux deux.
- **Aucun appel à un tiers** (règle de la maison) : par défaut, le noyau
  Pyodide se charge depuis un CDN public. Pyodide, ses paquets et les
  polices sont **servis par le conteneur**, et l'épreuve se fait avec un
  bloqueur, toutes requêtes vers l'extérieur refusées.

### 2.2 L'extension Markdown

Une extension JupyterLab, précompilée dans le site, qui **remplace l'analyseur
Markdown** des cellules et des sorties (`IPython.display.Markdown`) par le
nôtre : markdown-it, avec

- **nos encadrés** (`> [!type]` — couleurs, numérotation, pli,
  `[!indication]` en ligne) et les types d'Obsidian ;
- **nos wikilinks** (`![[nom]]`, `![[nom.pdf#2]]`), résolus dans le dossier
  du notebook ;
- **KaTeX, avec nos réglages** — `throwOnError: false`, et le préambule du
  centre (0.32.11). JupyterLab retire les formules avant l'analyseur et les
  compose ensuite dans le DOM (`releve.md` § 4) : KaTeX entre comme moteur de
  formules (`ILatexTypesetter`), pas par `@vscode/markdown-it-katex`.

Le code de rendu du socle (`lib/lms/rendu-markdown.ts`, `encadres.ts`) est
**partagé**, pas recopié : ce qui s'en extrait pour l'extension reste la
source des deux.

**L'ordre des priorités** (Sadik, 19 oct.) :

1. **Ce que la plateforme fait déjà**, à l'identique : nos encadrés, nos
   inclusions, KaTeX avec nos réglages. C'est la première exigence.
2. **La portabilité entrante, sans faille, pour ce que KaTeX sait faire.**
   Un notebook écrit dans Jupyter ou JupyterLab vanilla doit se lire chez nous
   comme chez lui :
   - les formules `$…$`, `$$…$$`, `\(…\)`, `\[…\]`, et les environnements
     LaTeX nus (`\begin{align}…\end{align}`) qu'on écrit sans dollars ;
   - les macros définies dans une cellule (`\newcommand`, `\def`) et
     réutilisées dans les suivantes, comme MathJax les garde : KaTeX le fait
     si toutes les formules d'un notebook partagent la même table `macros` ;
   - les pièces jointes des cellules (`attachment:image.png`), le HTML brut,
     les tableaux, le texte barré, les ancres des titres.

   Elle s'éprouve sur un **corpus** de notebooks vanilla — dont ceux qui
   servent en prépa — rendu par l'analyseur par défaut et par le nôtre :
   aucune différence de sens tolérée.
3. **Non prioritaire : ce que MathJax fait et KaTeX non.** Les commandes à
   argument optionnel (`\newcommand{\f}[2][x]{…}` : KaTeX n'admet que des
   arguments obligatoires), `\require`, les extensions de MathJax. Elles se
   relèvent au corpus et se signalent ; on ne les comble pas dans ce chantier.

La portabilité sortante n'est pas un but : ailleurs, un encadré se lit en
citation, une formule reste du LaTeX.

### 2.3 Le thème

JupyterLab se thème par ses variables CSS (`--jp-*`) et un gestionnaire de
thèmes qu'une extension peut enrichir. Le chantier cherche :

- à **porter nos jetons de thème** (couleurs, clair/sombre, polices) dans
  un thème JupyterLab, plutôt qu'à redéfinir le style de l'interface ;
- à **suivre le thème de la plateforme** à l'ouverture (clair ou sombre) ;
- **Tailwind**, si la chaîne de construction d'une extension JupyterLite
  l'admet — à vérifier ; sinon, les mêmes jetons en CSS.

## 3. Où il vit

**Un conteneur à lui**, hors du socle, comme Overleaf : un site statique,
construit (`jupyter lite build`) dans l'image et servi par un nginx.

**Une origine à lui.** Un notebook exécute du code arbitraire — celui de
l'élève, ou celui d'un notebook partagé. Servi sous `az.mpstar.ma`, il
pourrait appeler les API du socle avec la session de qui l'ouvre. Il a donc
son propre nom d'hôte : **`py.mpstar.ma`** (Sadik, 19 oct.). Le certificat et
la configuration nginx relèvent de `root` : l'agent prépare les commandes
exactes, Sadik les exécute.

## 4. Ce qu'on ne fait pas (pas encore)

- **L'enregistrement dans Files.** Par défaut, JupyterLite garde les
  notebooks dans le navigateur. Les y relier — le dossier personnel de
  l'élève, les notebooks d'une publication — est un chantier à suivre ; d'ici
  là, l'import et l'export de fichiers.
- **L'ouverture depuis le LMS** (un notebook joint à une publication qui
  s'ouvre dans JupyterLite) : avec l'enregistrement dans Files.
- JupyterHub, les noyaux côté serveur.
- **Le code exécuté dans un texte du socle** — un tutoriel qui fait tourner
  ses exemples sur place : chantier 0.71, sur le même bundle Pyodide.
- **Le préambule KaTeX** est posé (0.32.11) : l'extension le lit
  (`/api/lms/preambule`, `lib/lms/preambule.ts`), et y ajoute la table
  partagée entre les cellules d'un notebook.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la doc | les versions posées (JupyterLite, le noyau Pyodide, Pyodide, JupyterLab 4) et leur doc lue : le remplacement de l'analyseur Markdown, les thèmes, la chaîne de construction d'une extension, le service hors CDN ; consigné avant tout code |
| 2 — le conteneur | l'image (site construit, Pyodide et ses paquets servis sur place, sympy compris — le bundle que 0.71 charge aussi), nginx, la bascule ; épreuve au bloqueur ; l'hôte et le certificat préparés pour Sadik |
| 3 — le rendu partagé | ce que le socle et l'extension partagent du rendu Markdown, extrait sans rien changer à l'écran du socle |
| 4 — l'extension | encadrés, wikilinks, KaTeX ; les sorties `Markdown(...)` comprises |
| 5 — la portabilité entrante | le corpus vanilla, rendu des deux façons ; les écarts à zéro |
| 6 — le thème | nos jetons dans un thème JupyterLab, clair et sombre, suivant la plateforme ; Tailwind si la chaîne l'admet |
