# Journal — 0.70.1

## 19 oct. 2026

**Question — un notebook dans le socle ?** Sadik : JupyterLite reste
l'environnement complet, hors du socle, selon le plan de 0.70 ; mais un
texte du socle — un tutoriel — doit pouvoir exécuter son code sur place,
sans aller-retour entre onglets. Il pensait à des cellules envoyées à un
serveur, comme PreTeXt avec les serveurs publics de SageMath.

**Chemin écarté — un serveur public (SageMathCell, Binder).** Le code et
l'adresse de l'élève partiraient chez un tiers (règle de la maison : aucun
appel à un tiers).

**Chemin écarté — un serveur de calcul hébergé ici** (SageMathCell
auto-hébergé, ou les noyaux de JupyterHub). Un noyau par élève : une classe
qui exécute la même cellule au même moment dépasse la machine (cf. 0.70), et
le bac à sable, les droits et les quotas seraient à tenir de notre côté. À
reprendre seulement pour SageMath, qui n'existe pas dans Pyodide.

**Chemin écarté — Pyodide dans la page du socle** (ou dans un Worker de même
origine). Le code de l'élève y aurait la session de qui lit : il appellerait
les API du socle en son nom. D'où l'iframe d'origine opaque.

**Renumérotation** : ouvert sous `0.71`, ce chantier devient `0.70.1`
(Sadik, au début du lot 2 de 0.70) — une suite directe de 0.70.

**Question — où s'exécute le code ?** Sadik : le Markdown est l'affaire du
socle, qui reprend la main ; seul le code Python s'exécute hors du socle, et
la sortie est reformatée selon ses exigences. La page d'exécution vit sur
`py.mpstar.ma`, l'origine de JupyterLite.

**Chemin écarté — un cadre d'origine opaque servi par le socle**
(`sandbox` sans `allow-same-origin`). Il isolait aussi, mais le code
restait servi par le socle, et Pyodide, chargé depuis `py.mpstar.ma`, y
demandait CORS et `Cross-Origin-Resource-Policy`. Sur l'origine de
JupyterLite, le code est réellement hors du socle, et Pyodide est chez lui.

**Contradiction** (lot 1) : le plan encadrait la page d'exécution par
`sandbox="allow-scripts"` seul. Un tel cadre a une origine opaque, et un
Worker exige l'origine de sa page : aucun Worker ne s'y crée depuis
`py.mpstar.ma`. Le cadre garde son origine (`allow-same-origin`) ; elle
n'est pas celle du socle, et `sandbox` ferme encore la navigation de la page,
les fenêtres et les formulaires.

**Contradiction** (lot 1) : le plan tenait le cadre pour coupé des cookies
du socle. `py.mpstar.ma` et `az.mpstar.ma` sont du même site : les cookies
`SameSite=Lax` partent de l'un vers l'autre. Le socle s'en garde déjà — la
garde d'origine de 0.41 refuse toute écriture qui n'est pas `same-origin`, et
une lecture sans CORS reste illisible —, et la politique de contenu du cadre
interdit au code de l'élève de joindre le socle. L'épreuve du lot 2 le
vérifie.

**Relevé** (lot 2, banc : Chromium sans tête, une page parente servie sous
`https://az.mpstar.ma` avec un cookie de session `SameSite=Lax`, les requêtes
vers `https://py.mpstar.ma` détournées vers l'image d'essai, toute autre
refusée et notée) : `print` et la valeur d'une cellule ; une intégrale sympy
en LaTeX ; une variable d'une cellule reprise dans la suivante ; une figure
matplotlib en SVG, après la valeur ; une erreur, sa trace ramenée à la
cellule ; `while True: pass`, interrompu — le Worker relancé, la cellule
suivante exécutée. Vers le socle, `fetch` GET et POST avec
`credentials: "include"` : refusés dans le navigateur, aucune requête
n'atteint `az.mpstar.ma`. `micropip.install` d'un paquet absent de Pyodide :
refusé, PyPI jamais joint. Aucune requête vers l'extérieur.

**Relevé** (lot 5, banc contre `https://py.mpstar.ma` en ligne, page
parente simulée sous `az.mpstar.ma`) : les sept cellules du tutoriel
« Python dans le texte », dans l'ordre — dérivée, intégrale impropre,
limite et développement limité, résolution, diagonalisation (sympy, en
LaTeX), suite récurrente et sa figure (numpy, matplotlib), point fixe et
intégrale (scipy). La première, 8 s depuis un cache vide ; les autres, au
plus 4 s. Le socle n'est pas atteint, rien ne sort. Le tutoriel est posé en
brouillon au nom de Sadik, dans *Tutoriels*. L'écran du socle lui-même —
la visionneuse, les cellules montées, au bureau et au téléphone — n'est pas
éprouvé : il demande une session.

**Question — un tutoriel ou deux ?** Sadik (19 oct.) : en deux. *Python sur
la plateforme : JupyterLite et les notebooks maison* — JupyterLite à son
adresse publique, tout vivant dans le navigateur ; les notebooks maison et
leur but (non pas apprendre Python, mais des documents de matière plus
vivants), par l'exemple seulement. *Préparer un notebook maison* — où
l'écrire, la cellule, `@interact` et l'animation, les deux exemples repris
pas à pas.

**Contradiction — sympy à égalité avec numpy et matplotlib.** Le premier
tutoriel le mettait en tête. Le programme officiel n'en dit rien : la
physique-chimie cite matplotlib (courbes, courbes paramétrées, `hist`),
numpy (`polyfit`, `random.normal`), et de scipy `optimize.bisect` et
`integrate.odeint` seulement (`data/programmes/phys-mpsi.md`,
`chim-mpsi.md`). Les exemples s'y tiennent — régression, oscillateur par
`odeint`, binomiale par `math.comb` (non plus `scipy.stats`), courbe
paramétrée — ; sympy, utile surtout aux professeurs de mathématiques, aura
son article à part.

**Relevé** : les cellules des deux tutoriels, en ligne et dans l'ordre —
4 et 7 cellules au rendu (l'exemple de syntaxe, dans un bloc
````` ````markdown `````, reste du code) ; aucune erreur, aucune formule
fautive, rien vers l'extérieur ; le `;` final tait bien la valeur. Le
brouillon d'origine réécrit sous garde (empreinte et état de brouillon
vérifiés dans la transaction) ; le second posé en brouillon.

**Question — un article sur SymPy.** Sadik (19 oct.) : son notebook
*AlgLinWithSympy* (495 cellules), adapté en un document interactif,
« Calcul matriciel avec Sympy », centré sur le calcul matriciel ; les
polynômes mentionnés, sans les équations algébriques ; SymPy disponible par
défaut, les élèves invités à expérimenter sur place ou dans JupyterLite.

**Chemins écartés, à l'adaptation** : les racines, les extensions de corps
(`AlgebraicNumber`, `extension=`) et la décomposition en éléments
simples — les équations algébriques ; les matrices symboliques
(`MatrixSymbol`, `BlockMatrix`), secondaires ; la réduction d'une matrice
aux valeurs propres non rationnelles (`jordan_form` en 8 s dans le
notebook, davantage dans un navigateur) ; l'évaluation d'un polynôme par
une méthode greffée sur `Poly`, remplacée par Horner en quelques lignes.

**Contradiction** : une liste de matrices — un noyau, une forme échelonnée,
des éléments propres — sortait en `repr` ; une `Matrix` n'est pas un
`Basic` de sympy, et `eigenvects` imbrique ses matrices. Corrigé dans le
Worker.

**Relevé** : les 20 cellules de l'article, en ligne et dans l'ordre, sans
erreur — la réduite de Jordan symbolique, la plus lente, en 5 s ; les 35
sorties LaTeX entières composées par KaTeX sans faute. Posé en brouillon,
rubrique *Articles*, au nom de Sadik.

**Question — un second notebook.** Sadik (20 oct.) : *PolMin.ipynb*, traité
de la même façon — « Une méthode de calcul du polynôme minimal d'une matrice
carrée », document interactif.

**Contradiction — `polmin` ne rendait rien à sa relance.** Dans le
notebook, la fonction se rappelle sans rendre le résultat (`polmin(A)` au
lieu de `return polmin(A)`) : quand le premier vecteur ne suffit pas, elle
rend `None`, et son compteur ne remonte pas. Réécrite en boucle ; l'exemple,
qui supposait le rang égal à 5, lit le polynôme sur la colonne du rang réel.

**Relevé** : les 7 cellules, en ligne et dans l'ordre, sans erreur — 200
vecteurs en 1 s, l'expérience des matrices cycliques (`@interact`, 50
matrices) en moins d'une seconde ; aucune formule fautive. Posé en
brouillon, rubrique *Articles*, au nom de Sadik.
