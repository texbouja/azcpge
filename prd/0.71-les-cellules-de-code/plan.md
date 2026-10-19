# 0.71 — Les cellules de code

Sadik, 19 oct. 2026 :

> On aurait besoin de la possibilité d'émuler un notebook de l'intérieur du
> socle. Je pense par exemple aux *Tutoriels* : un notebook capable
> d'exécuter du code y a un sens, les élèves apprendraient mieux de cette
> façon sans être obligés de faire des allers-retours entre plusieurs
> onglets.

JupyterLite (0.70) reste l'environnement complet, sur son origine à lui.
Ici, un texte du socle porte des cellules de code qui s'exécutent **sur
place**, sous le texte qui les explique.

## 1. Le choix

**Le calcul dans le navigateur de l'élève, par Pyodide** — le noyau de
JupyterLite (0.70), le même bundle : numpy, scipy, matplotlib, sympy. Le
socle rend le Markdown comme aujourd'hui ; une cellule s'exécute dans un
bac à sable de la page et rend sa sortie, que le socle met en forme.

Le serveur ne sert que des fichiers : la charge ne dépend pas du nombre
d'élèves. Les cellules d'une page partagent un même Python, comme un
notebook — une variable définie plus haut sert plus bas.

Écartés (journal) : un serveur public (SageMathCell, Binder), un serveur de
calcul hébergé ici, Pyodide dans la page même du socle.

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

### 2.4 Le bac à sable

Du code arbitraire dans la page du socle appellerait ses API avec la
session de l'élève. Donc :

- Pyodide tourne dans une **iframe `sandbox="allow-scripts"`, sans
  `allow-same-origin`** — une origine opaque : ni cookies, ni stockage, ni
  DOM du socle — et, dedans, dans un Web Worker, pour pouvoir
  l'interrompre ;
- la page et l'iframe ne se parlent que par `postMessage` : le code part,
  la sortie revient en données ;
- une CSP ferme le réseau de l'iframe, sauf la source du bundle.

L'épreuve : depuis une cellule, `fetch` vers une API du socle n'obtient rien
d'authentifié ; ni cookie, ni accès à la page.

### 2.5 Le papier

Le PDF d'un texte (Typst) imprime la cellule comme un bloc de code, sans
sortie.

## 3. Ce qui en dépend

**Le bundle Pyodide, servi sur place** (0.70, lot 2) : un seul pour les deux
chantiers. Servi par le conteneur de JupyterLite, ou par le socle — tranché
au lot 1, avec le nom d'hôte de 0.70. Aucun appel à un CDN.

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
| 1 — la doc | la version de Pyodide (celle de JupyterLite en 0.70) et sa doc : chargement hors CDN, Worker dans une iframe d'origine opaque, interruption, matplotlib en SVG ; les cookies et la CSP d'une origine opaque ; d'où sert le bundle ; consigné avant tout code |
| 2 — le bac à sable | l'iframe, le Worker, le protocole `postMessage` ; l'épreuve de l'isolement |
| 3 — les cellules | la marque `exec`, ▶, *Tout exécuter*, l'ordre, la modification, *Interrompre* |
| 4 — les sorties | texte, erreurs, SVG, LaTeX par KaTeX et le préambule, Markdown par notre rendu ; le PDF |
| 5 — un tutoriel | un tutoriel d'exemple, posé dans *Files* ; vérifié au téléphone |
