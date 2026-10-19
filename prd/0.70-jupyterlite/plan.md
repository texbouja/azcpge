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

Puis, au début du lot 2 :

> Puisque JupyterLite vivra dans son propre environnement, on intervient le
> moins sur sa logique d'intégration pour ne pas être obligé de tout
> réadapter en cas de mise à jour. On se contentera d'un habillage CSS
> conforme à celui de la plateforme par configuration ou au pire par
> injection CSS. Par contre pour 0.70.1, le parsing Markdown dans le socle
> redevient notre affaire et on reprend la main. Seul le code Python est
> exécuté hors socle, et la sortie est reformatée selon les exigences du
> socle.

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
- **Un seul Pyodide pour la plateforme** : le calcul des cellules de code
  du socle (0.70.1) se fait sur cette même origine, avec la même
  distribution.
- **Aucun appel à un tiers** (règle de la maison) : par défaut, le noyau
  Pyodide se charge depuis un CDN public. Pyodide, ses paquets et les
  polices sont **servis par le conteneur**, et l'épreuve se fait avec un
  bloqueur, toutes requêtes vers l'extérieur refusées.

### 2.2 JupyterLite tel quel

**On n'intervient pas sur sa logique** (Sadik, 19 oct.) : JupyterLite vit dans
son propre environnement, et chaque mise à jour doit pouvoir se poser sans
rien réadapter. Ni extension, ni analyseur Markdown, ni moteur de formules à
nous : ses cellules Markdown se rendent par marked et MathJax, comme dans
Jupyter. La portabilité, dans les deux sens, en découle.

Ce qui se règle passe par la **configuration** que JupyterLite prévoit
(`jupyter-lite.json`, `overrides.json`) : Pyodide sur place, PyPI fermé, les
greffons qui appellent l'extérieur désactivés.

### 2.3 L'habillage

Un habillage CSS conforme à celui de la plateforme — couleurs, clair et
sombre, polices :

- **par configuration** d'abord : les réglages de thème de JupyterLab
  (`@jupyterlab/apputils-extension:themes` — `overrides` des variables
  `--jp-*`, `adaptive-theme` pour suivre le clair ou le sombre du système) ;
- **au pire par injection** d'une feuille CSS servie par le conteneur, qui
  ne redéfinit que des variables `--jp-*` et ne touche à aucune structure.

Nos encadrés, nos inclusions et le préambule KaTeX n'y entrent pas : ils sont
l'affaire du socle (0.70.1).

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
  ses exemples sur place, le Markdown rendu par le socle : chantier 0.70.1.
- Une extension JupyterLab : encadrés, inclusions, KaTeX et préambule.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la doc | les versions posées (JupyterLite, le noyau Pyodide, Pyodide, JupyterLab 4) et leur doc lue (`releve.md`) |
| 2 — le conteneur | l'image (site construit, Pyodide complet servi sur place, PyPI fermé), nginx, la bascule ; épreuve au bloqueur ; l'hôte et le certificat préparés pour Sadik |
| 3 — l'habillage | nos jetons en variables `--jp-*`, clair et sombre, par configuration ou par une feuille injectée ; vérifié au téléphone |
