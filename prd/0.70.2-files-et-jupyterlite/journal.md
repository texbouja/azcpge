# Journal — 0.70.2

## 19 oct. 2026

**Question — ce que le pont permet.** Un notebook approuvé exécute du
JavaScript dans la page de JupyterLite et pourrait parler au pont. Le
sélecteur (le pont montre Files, ne touche qu'à ce que l'élève désigne) ou
un lecteur Files dans le panneau de JupyterLite (confortable, mais le pont
répond à toute demande de la page) ? Recommandé : le sélecteur.

**Chemin écarté — `?fromURL=` de JupyterLite** pour ouvrir un fichier de
Files : JupyterLite irait chercher l'adresse lui-même, ce que sa politique
de contenu interdit hors de son origine ; et l'ouvrir lui faudrait un
fichier lisible sans session.

**Chemin écarté — passer le fichier à l'onglet ouvert par `postMessage`.**
`Cross-Origin-Opener-Policy: same-origin` sépare `py.mpstar.ma` de la page
qui l'ouvre : `window.opener` y est nul.
