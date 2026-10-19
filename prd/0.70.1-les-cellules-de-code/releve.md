# 0.70.1 — Relevé de la documentation (lot 1)

Relevé du 19 oct. 2026. Pyodide 314.0.6 — celle que sert `py.mpstar.ma`
(0.70) —, sa documentation versionnée (`pyodide.org/en/314.0.6/`) ; pour le
socle, son code (`proxy.ts`, `lib/security/same-origin.ts`).

## 1. Pyodide dans un Worker

- **Un Worker de type module**, obligatoirement : « Pyodide requires a
  module-type worker because `pyodide.asm.mjs` is an ES module ».
  `new Worker(url, { type: "module" })`, puis
  `import { loadPyodide } from "<origine>/static/pyodide/pyodide.mjs"`.
- `loadPyodide({ indexURL, packages, env, … })` : `indexURL` vaut par défaut
  le dossier d'où vient `pyodide.mjs` — la distribution servie sur place ;
  `env` fixe des variables d'environnement (`MPLBACKEND`).
- `loadPackagesFromImports(code, { messageCallback, errorCallback,
  checkIntegrity })` charge ce que le code importe ; l'intégrité est vérifiée
  par défaut.
- `runPythonAsync(code, { globals, locals, filename })` rend la valeur de la
  dernière expression.
- Le protocole de la doc : `{ id, python, context }` → `{ id, result }` ou
  `{ id, error }`. Un Worker n'a pas de DOM : tout passe par messages.
- **Aucune option ne restreint les téléchargements** à `indexURL` :
  `loadPackage` accepte une URL absolue. La politique de contenu de la page
  d'exécution (`connect-src 'self'`) en tient lieu.

## 2. Les sorties

- `setStdout` / `setStderr` : `batched(texte)` (une ligne, ou un morceau
  vidé), `raw(octet)`, ou `write(Uint8Array)`. Dans un navigateur, la sortie
  va par défaut à `console.log`.
- `setStdin({ error: true })` : toute lecture lève une erreur — `input()`
  n'est pas pris en charge (voir § 3).
- **matplotlib** : la doc de 314.0.6 n'en dit rien (ni moteur par défaut, ni
  Worker). Ce sera matplotlib tel quel : moteur `agg`
  (`env: { MPLBACKEND: "agg" }`), les figures ouvertes enregistrées en SVG
  après chaque cellule, puis fermées — ce que fait `matplotlib-inline` dans
  Jupyter. À éprouver au lot 2.
- Les sorties riches suivent le protocole d'IPython, sans IPython :
  `_repr_latex_`, `_repr_svg_`, `_repr_markdown_`, `_repr_png_`, sinon
  `repr`. Rien de cela n'est de Pyodide : c'est le contrat des objets Python
  (sympy, `IPython.display.Markdown`).

## 3. Interrompre

`setInterruptBuffer` demande un `SharedArrayBuffer`, donc une page isolée
(COOP / COEP). **Un cadre ne l'est que si la page qui l'encadre l'est
aussi** — le socle ne l'est pas, et ne le sera pas (il encadre et charge
d'autres origines). Sans mémoire partagée :

- *Interrompre* **termine le Worker** et en relance un neuf : l'état Python
  de la page est perdu, les cellules sont à réexécuter ;
- `input()` n'est pas possible (il attendrait de façon synchrone une
  réponse de la page).

## 4. Le cadre et son isolement

- **Un Worker exige la même origine que sa page.** Un cadre
  `sandbox="allow-scripts"` sans `allow-same-origin` a une origine opaque : il
  ne peut créer aucun Worker depuis `py.mpstar.ma` (`SecurityError`). Le cadre
  garde donc son origine : `sandbox="allow-scripts allow-same-origin"`. C'est
  sans risque ici, l'origine du cadre n'étant pas celle du socle : `sandbox`
  y ferme encore la navigation de la page du socle, les fenêtres, les
  formulaires.
- **Le même site** : `py.mpstar.ma` et `az.mpstar.ma` partagent le site
  `mpstar.ma` — les cookies `SameSite=Lax` du socle partent avec une requête
  de l'un vers l'autre. Ce qui protège déjà le socle :
  - **la garde d'origine** (0.41, lot 2 ; `proxy.ts`) : toute écriture sur
    `/api/` et sur le relais JMAP exige `Sec-Fetch-Site: same-origin` — une
    requête de `py.mpstar.ma` est `same-site`, refusée (403) ;
  - une lecture part avec les cookies, mais **sans en-tête CORS** le socle ne
    la laisse pas lire à une autre origine.

  Et, du côté du cadre, la politique de contenu (`connect-src 'self'`, que le
  Worker reçoit aussi, servi avec elle) empêche le code de l'élève de joindre
  autre chose que `py.mpstar.ma`.
- **Encadrer** : la page d'exécution n'accepte que `az.mpstar.ma`
  (`frame-ancestors`) ; le reste du site garde `frame-ancestors 'none'`. Le
  socle ajoute `py.mpstar.ma` à son `frame-src` (`proxy.ts`).
- **COEP** : `py.mpstar.ma` sert `require-corp` ; une page qui le porte peut
  être encadrée par une page qui ne le porte pas. Le cadre n'est simplement
  pas isolé (§ 3).
- **`postMessage`** : chacun vérifie l'origine de l'autre (`event.origin`) ;
  la page d'exécution ne répond qu'à son parent.

## 5. Ce qui en découle pour la suite

| lot | |
|---|---|
| 2 | `jupyterlite/executeur/` : la page, le Worker (module), le protocole ; sa location nginx (`frame-ancestors https://az.mpstar.ma`) ; l'épreuve : depuis une cellule, aucun accès au socle |
| 3 | la marque `exec` dans `rendu-markdown.ts`, le cadre, ▶, *Tout exécuter*, l'ordre, la modification, *Interrompre* (le Worker terminé) |
| 4 | les sorties : texte, erreurs, SVG de matplotlib, LaTeX par KaTeX et le préambule, Markdown par notre rendu |
