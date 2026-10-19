# 0.70 — Relevé de la documentation (lot 1)

Relevé du 19 oct. 2026. La doc lue est celle des versions posées : la
documentation de JupyterLite est celle de l'archive des sources `v0.8.6`
(`docs/`) ; pour JupyterLab, le code publié des paquets `4.6.4` ; pour le
noyau, le schéma de réglages du paquet `0.8.6`.

## 1. Les versions

| | version | publiée |
|---|---|---|
| `jupyterlite-core` | 0.8.6 | 7 oct. 2026 |
| `jupyterlite-pyodide-kernel` | 0.8.6 | 10 sept. 2026 |
| JupyterLab (`jupyterlab`, paquets `@jupyterlab/*`) | 4.6.4 | 21 sept. 2026 |
| Notebook | 7.6.3 | 21 sept. 2026 |
| Pyodide (celle du noyau 0.8.6) | 314.0.6 — CPython 3.14.2 | 25 août 2026 |
| chaîne des extensions : `@jupyter/builder` | 1.2.3 | 4 sept. 2026 |

`jupyterlite-core` 0.8.6 exige `jupyterlab >=4.6.4,<4.7` et `notebook
>=7.6.3,<7.7` : les quatre se posent ensemble.

Dans Pyodide 314.0.6 : numpy 2.4.6, scipy 1.18.0, matplotlib 3.10.8,
**sympy 1.14.0** et mpmath 1.4.1 — sympy fait partie de la distribution.

## 2. Pyodide servi sur place

- Le noyau prend Pyodide **sur le CDN jsDelivr par défaut** (`pyodideUrl` :
  `https://cdn.jsdelivr.net/pyodide/v314.0.6/full/pyodide.mjs`), et un
  paquet absent **sur PyPI** (`piplite`). Les deux se ferment :
  - `jupyter lite build --pyodide <archive>` (ou `JUPYTERLITE_PYODIDE_URL`)
    recopie une distribution dans le site (`static/pyodide/`) et y règle
    `pyodideUrl` ;
  - `disablePyPIFallback: true` (`@jupyterlite/pyodide-kernel-extension:kernel`)
    coupe le repli sur PyPI.
- **La distribution complète** (`pyodide-314.0.6.tar.bz2`, 350 Mo
  compressés, 356 paquets) plutôt qu'un sous-ensemble : la doc de Pyodide ne
  décrit aucune façon de réduire `pyodide-lock.json`, et le navigateur ne
  télécharge que ce qu'il importe. Le disque a 309 Go libres.
- `import sympy` se résout par `loadPackagesFromImports` contre la
  distribution servie : ni `%pip`, ni sortie de la machine. Les 26 paquets
  de numpy, scipy, matplotlib, sympy et IPython (dépendances comprises) y
  sont.
- La doc de Pyodide demande le type `application/wasm` et des en-têtes CORS
  corrects ; rien sur la compression.

## 3. Isolement de l'origine (COOP / COEP)

Avec `Cross-Origin-Opener-Policy: same-origin` et
`Cross-Origin-Embedder-Policy: require-corp`, la page est
`crossOriginIsolated` : le noyau passe par la mémoire partagée (worker
*coincident*) — accès aux fichiers par le noyau et `input()` — au lieu du
Service Worker, que Firefox refuse en navigation privée. Tout étant servi
par le même conteneur, `require-corp` ne bloque rien.

**Pas d'interruption** : le noyau Pyodide 0.8.6 n'en a pas. Une boucle sans
fin se règle en redémarrant le noyau.

## 4. Le rendu Markdown dans JupyterLab 4.6

`renderMarkdown` (`@jupyterlab/rendermime`) :

1. **retire les formules** du texte (`removeMath`) ;
2. passe le reste à l'analyseur `IMarkdownParser` — celui de
   `@jupyterlab/markedparser-extension` par défaut ;
3. **remet les formules telles quelles** (`replaceMath`) ;
4. nettoie le HTML, s'il n'est pas approuvé (`renderHTML`) ;
5. compose les formules dans le DOM par `ILatexTypesetter` — MathJax, par
   `@jupyterlab/mathjax-extension`.

D'où :

- **l'analyseur ne voit jamais une formule.** Encadrés et inclusions vont
  par un `IMarkdownParser` (markdown-it), les formules par un
  `ILatexTypesetter` KaTeX. Les deux greffons d'origine se désactivent
  (`disabledExtensions`).
- **Un seul moteur de formules pour l'application** : une seule table
  `macros` KaTeX pour toutes les cellules, comme MathJax garde ses
  `\newcommand` d'une cellule à l'autre. Le préambule du centre (0.32.11)
  l'initialise.
- **Une cellule Markdown n'est jamais approuvée** (`MimeModel`, sans
  `trusted`) : son HTML passe toujours par le nettoyeur de JupyterLab
  (`@jupyterlab/apputils`, `Sanitizer`). Il garde `class`, `id`, `style`,
  `title`, et `details` / `summary` ; il **retire tout attribut `data-*`**.
  Le balisage de nos encadrés (`data-callout`) n'y survit pas tel quel. Le
  nettoyeur n'a pas d'API pour étendre ses attributs permis
  (`setAllowedSchemes`, `setAutolink`, `setAllowNamedProperties` seulement).
- Après le rendu, JupyterLab résout les adresses relatives des images
  (`handleUrls`, par le *resolver* du document) : `![[figure.png]]`, rendu en
  `<img src="figure.png">`, se lit dans le dossier du notebook.

## 5. Les thèmes

- Les réglages de `@jupyterlab/apputils-extension:themes` : `theme`,
  `adaptive-theme` (suivre le système), `preferred-light-theme`,
  `preferred-dark-theme`, `overrides` (variables CSS `--jp-*`).
- Un thème est une extension qui s'inscrit auprès du gestionnaire de thèmes.
- **Aucun paramètre d'URL pour le thème** (`docs/howto/configure/urls.md` :
  `path`, `mode`, `workspace`, `reset`…). Suivre la plateforme, d'une autre
  origine, passe par notre extension, qui lit son propre paramètre.

## 6. La chaîne de construction d'une extension

- Le gabarit actuel construit par **`@jupyter/builder`** 1.2.3
  (`jupyter-builder build`), et non plus par `@jupyterlab/builder` (resté à
  4.5.x sur npm).
- Une extension *précompilée* s'installe comme un paquet Python dans
  l'environnement de `jupyter lite build`, qui la recopie dans le site.
- Les feuilles passent par `css-loader` ; `jupyterlab.webpackConfig` permet
  d'ajouter une configuration.
- **Tailwind** : la feuille se compile par le CLI de Tailwind **avant** la
  construction, et la chaîne la reprend comme une feuille ordinaire. Sans le
  *preflight* de Tailwind, qui défigurerait l'interface de JupyterLab ; ses
  classes ne s'appliquent qu'au rendu de nos cellules.

## 7. Ce qui en découle pour la suite

| lot | |
|---|---|
| 2 | `jupyter lite build --pyodide pyodide-314.0.6.tar.bz2`, `disablePyPIFallback` ; nginx : `application/wasm`, COOP / COEP ; `py.mpstar.ma` ; épreuve au bloqueur |
| 4 | `IMarkdownParser` (markdown-it, encadrés, inclusions) et `ILatexTypesetter` (KaTeX, une table `macros`, le préambule) ; encadrés marqués par classes, faute d'attributs `data-*` |
| 6 | un thème JupyterLab sur nos jetons ; le clair ou le sombre de la plateforme par un paramètre que lit l'extension |

**Pour 0.71** : le bundle servi par `py.mpstar.ma` devra l'être aussi à une
iframe d'origine opaque — CORS (`Access-Control-Allow-Origin`) et
`Cross-Origin-Resource-Policy: cross-origin` sur `static/pyodide/`. À
trancher au lot 1 de 0.71.
