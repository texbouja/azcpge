# 0.70.1 — Les cellules de code

Sadik, 19 oct. 2026 :

> On aurait besoin de la possibilité d'émuler un notebook de l'intérieur du
> socle. Je pense par exemple aux *Tutoriels* : un notebook capable
> d'exécuter du code y a un sens, les élèves apprendraient mieux de cette
> façon sans être obligés de faire des allers-retours entre plusieurs
> onglets.

Puis, au début du lot 2 de 0.70 :

> Pour 0.70.1, le parsing Markdown dans le socle redevient notre affaire et
> on reprend la main. Seul le code Python est exécuté hors socle, et la
> sortie est reformatée selon les exigences du socle.

JupyterLite (0.70) reste l'environnement complet, sur son origine à lui, et
tel quel. Ici, un texte du socle porte des cellules de code qui s'exécutent
**sur place**, sous le texte qui les explique. Le texte — Markdown, encadrés,
inclusions, formules et préambule — est rendu par le socle ; seul le code
part à l'exécution.

## 1. Le choix

**Le calcul dans le navigateur de l'élève, par Pyodide, hors du socle** :
une page d'exécution servie par `py.mpstar.ma` — l'origine de JupyterLite,
la même distribution de Pyodide (numpy, scipy, matplotlib, sympy) — dans un
cadre de la page du socle. Le code y part, la sortie en revient en données,
et le socle la met en forme.

Le serveur ne sert que des fichiers : la charge ne dépend pas du nombre
d'élèves. Les cellules d'une page partagent un même Python, comme un
notebook — une variable définie plus haut sert plus bas.

Écartés (journal) : un serveur public (SageMathCell, Binder), un serveur de
calcul hébergé ici, Pyodide dans la page même du socle, un cadre d'origine
opaque servi par le socle.

## 2. Ce que le chantier doit tenir

### 2.1 L'écriture

Un bloc de code devient une cellule par une marque sur sa clôture :

    ```python exec
    import sympy as sp
    x = sp.symbols('x')
    sp.integrate(sp.sin(x)**2, x)
    ```

Sans la marque, le bloc reste un exemple de code. Le Markdown se lit tel
quel dans *Files*, et le texte reste celui de l'auteur : aucune sortie n'y
est écrite.

### 2.2 L'écran

- **▶** par cellule, et **Tout exécuter** pour le texte ; l'ordre
  d'exécution se lit (`[3]`), comme dans Jupyter.
- **Le noyau ne démarre qu'au premier ▶**, jamais à l'ouverture du texte.
- **La cellule se modifie** (CodeMirror, déjà dans le socle) et se
  **rétablit** ; rien ne s'enregistre.
- **Interrompre** : une boucle sans fin ne fige pas la page. Le noyau se
  relance, et l'état de la page avec lui.
- Partout où le socle lit du Markdown (`rendu-markdown.ts`) ; la première
  application est *Tutoriels*.

### 2.3 Les sorties

Des **données**, nettoyées par le socle comme tout le reste :

- le texte (`print`, erreurs, la valeur de la dernière ligne) ;
- les figures matplotlib, en SVG ;
- les expressions sympy, en LaTeX (`_repr_latex_`), rendues par KaTeX
  **avec le préambule du centre** (0.32.11) ;
- `IPython.display.Markdown`, par notre rendu (encadrés, formules).

### 2.4 L'exécution, hors du socle

Du code arbitraire dans la page du socle appellerait ses API avec la
session de l'élève. Il s'exécute donc **sur l'origine de JupyterLite** :

- **la page d'exécution** est servie par le conteneur de `py.mpstar.ma`, à
  côté du site JupyterLite et sans rien lui emprunter : elle charge Pyodide
  par son API (`loadPyodide`), depuis la distribution servie sur place, et
  exécute dans un Web Worker — pour que la page du socle ne fige pas, et
  qu'*Interrompre* termine le Worker ;
- le socle l'ouvre dans une **iframe**
  (`sandbox="allow-scripts allow-same-origin"` : un Worker exige l'origine de
  sa page — `releve.md` § 4) ; une autre origine que le socle : ni son
  stockage, ni son DOM, et ses écritures refusées par la garde d'origine
  (0.41). Ils ne se parlent que par `postMessage`, chacun vérifiant l'origine
  de l'autre ;
- la page d'exécution n'accepte d'être encadrée que par `az.mpstar.ma`
  (`frame-ancestors`) ; sa CSP ferme le réseau, sauf sa propre origine ;
- **la sortie revient en données** (texte, SVG, LaTeX, Markdown), jamais en
  HTML à insérer tel quel : le socle la met en forme et la nettoie.

L'épreuve : depuis une cellule, `fetch` vers une API du socle n'obtient rien
d'authentifié ; ni cookie, ni accès à la page.

### 2.5 Le papier

Le PDF d'un texte (Typst) imprime la cellule comme un bloc de code, sans
sortie.

## 3. Ce qui en dépend

**Le conteneur de `py.mpstar.ma`** (0.70, lot 2) : Pyodide complet servi
sur place, aucun appel à un CDN. La page d'exécution s'y ajoute ; même
origine que Pyodide, donc ni CORS ni en-têtes de ressource croisée.

## 4. Ce qu'impose le navigateur

- **Le premier chargement** : environ 10 Mo pour Pyodide, quelques dizaines
  avec scipy et matplotlib ; le navigateur les garde ensuite. Seuls les
  paquets importés se chargent.
- **Le téléphone** : la mémoire est la limite. numpy et sympy y passent ; un
  gros calcul scipy peut échouer. À éprouver sur un vrai appareil.
- **SageMath** n'existe pas dans Pyodide : sympy couvre le calcul formel de
  prépa. Sage demanderait un serveur de calcul (journal).
- `input()` n'est pas pris en charge.

## 5. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la doc | Pyodide 314.0.6 (celle de 0.70) et sa doc : `loadPyodide` hors CDN, Worker, interruption, matplotlib en SVG, `_repr_latex_` ; l'iframe d'une autre origine, `frame-ancestors`, la CSP du socle ; consigné avant tout code |
| 2 — la page d'exécution | servie par `py.mpstar.ma`, le Worker, le protocole `postMessage` ; l'épreuve de l'isolement |
| 3 — les cellules | la marque `exec`, ▶, *Tout exécuter*, l'ordre, la modification, *Interrompre* |
| 4 — les sorties | texte, erreurs, SVG, LaTeX par KaTeX et le préambule, Markdown par notre rendu ; le PDF |
| 5 — un tutoriel | un tutoriel d'exemple, posé dans *Files* ; vérifié au téléphone |
