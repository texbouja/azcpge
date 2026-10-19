# 0.70.3 — @interact dans les cellules

Sadik, 19 oct. 2026 : une cellule `@interact` de SageMathCell — des
curseurs, une sortie qui suit — fonctionne sur une page qui ne fait
qu'envoyer du code à un serveur d'exécution ; le même geste dans les
cellules du socle (0.70.1). Les widgets d'ipywidgets restent de côté.

Le modèle, sa page de cours de 2023 (PreTeXt, SageMathCell) :

    @interact
    def binomial_histogram(n=slider(1, 50, 1, default=10, label="n"),
                           p=slider(0.01, 1, 0.01, default=0.5, label="p")):
        ...

## 1. Comment

Comme SageMathCell, sans ipywidgets :

1. **la page d'exécution** (0.70.1) lit les arguments de la fonction décorée
   et envoie la **description des contrôles, en données** ; elle exécute la
   fonction aux valeurs par défaut ;
2. **la cellule du socle dessine les contrôles** — curseur, case, liste,
   champ —, à nos couleurs, et utilisables au téléphone ;
3. à chaque changement, les valeurs repartent ; la fonction se réexécute, et
   ses sorties **remplacent** celles d'avant. Une seule réexécution à la
   fois : la dernière valeur l'emporte, les intermédiaires ne s'empilent pas.

Les sorties restent celles des cellules : LaTeX par KaTeX, figures, texte.
Aucun HTML ne vient de Python.

## 2. Les écritures admises

`interact` est là d'office, sans import, comme chez Sage.

| Écriture | Contrôle |
|---|---|
| `slider(a, b, pas, default=, label=)` (Sage) | curseur de `a` à `b` |
| `slider([v1, v2, …])` (Sage) | curseur sur ces valeurs |
| `(a, b)`, `(a, b, pas)` | curseur ; entiers : pas de 1 ; réels : 100 crans |
| `checkbox(default=, label=)`, `True` / `False` | case |
| `selector([…], default=, label=)`, une liste | liste de choix |
| `input_box(default=, label=)`, une chaîne | champ de texte |
| `("étiquette", contrôle)` | le contrôle, sous cette étiquette |

Ce sont les abréviations de SageMathCell (`automatic_control`) et
d'ipywidgets là où elles s'accordent. Le reste du code Sage (`bar_chart`,
`binomial`…) s'écrit en matplotlib, scipy ou sympy : Sage n'existe pas dans
Pyodide.

## 3. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — la doc | `interact_sagecell.py` (SageMathCell) : les contrôles, les abréviations ; consigné (`releve.md`) |
| 2 — l'exécution | `interact`, `slider`, `checkbox`, `selector`, `input_box` dans la page d'exécution ; le protocole ; au banc |
| 3 — la cellule | les contrôles dans la cellule du socle, la réexécution, une à la fois ; au téléphone |
| 4 — l'exemple | la binomiale de 2023, réécrite, dans le tutoriel « Python dans le texte » |
| 5 — l'animation | ▶ à côté d'un curseur : il avance d'un cran à chaque sortie rendue, en boucle ; une famille de courbes paramétrées dans le tutoriel (Sadik, 19 oct.) |
