# Journal — 0.70.3

## 19 oct. 2026

**Question — `@interact` sans serveur Sage ?** Sadik : SageMathCell le fait
sur une page qui n'envoie que du code à un serveur ; les cellules du socle
devraient le pouvoir. Réponse : oui, par le même protocole — la description
des contrôles en données, la page qui les dessine, la fonction réexécutée.
L'estimation d'abord donnée (« un gestionnaire de widgets, nettement plus
lourd ») visait le protocole d'ipywidgets, qui n'est pas nécessaire.

**Chemin écarté — ipywidgets dans les cellules** (Sadik : de côté pour
l'instant) : un gestionnaire de widgets dans le socle et le dialogue des
`comm` de Jupyter, pour un geste que le protocole de SageMathCell rend à
moindres frais.

**Relevé** (lot 2) : le module seul, sous CPython, avec un faux pont — la
cellule de 2023 (`slider(1, 50, 1, default=10)`, `slider(0.01, 1, 0.01,
default=0.5)`) : deux curseurs de 50 et 100 valeurs, placés sur 10 et 0,5 ;
les abréviations ; une erreur dans la fonction, gardée dans sa zone ; une
fonction sans défaut, refusée. Puis au banc (image d'essai, page parente
simulée) : la binomiale réécrite en numpy et scipy — contrôles, figure et
`E(X) = 5.00` ; `interagir` n = 30, p = 0,2 → `E(X) = 6.00`, dans la zone
`i1` ; une interaction inconnue, refusée.

**Chemin écarté — le module dans le gabarit JavaScript du Worker**, comme
le préambule : une barre oblique sur deux s'y perd (l'avertissement `\d` de
0.70.1). Il vit dans `interaction.py`, que le Worker charge de sa propre
origine.

**Relevé** (lots 3 et 4) : les contrôles dessinés par le socle, au banc
statique (rendu React, CSS du socle) à 390 px, clair et sombre — deux
curseurs, une case, un choix à boutons, un champ, tenus dans la largeur ;
aux tests, trois mouvements de curseur pendant une réexécution n'en font
qu'une de plus, à la dernière valeur. En ligne, contre `py.mpstar.ma` : les
huit cellules du tutoriel « Python dans le texte », dont la binomiale de
2023 — contrôles, figure, `E(X) = np = 5.00`. Le brouillon mis à jour
(intact depuis sa pose). L'écran du socle lui-même, curseurs en main, n'est
pas éprouvé : il demande une session.

**Question — des animations ?** Sadik : une famille de courbes paramétrées
qui suit son paramètre, dans matplotlib. Réponse : ▶ sur un curseur, qui le
fait avancer d'une sortie rendue à la suivante — rien à changer côté Python.
Lot 5.

**Chemin écarté, pour l'instant — l'animation calculée d'avance**
(`FuncAnimation`, `animate` de Sage), proposée avec ▶ : Sadik retient la
famille de courbes, que ▶ suffit à animer.

**Relevé** (lot 5) : aux tests, le cran suivant (le maximum montré avant de
repartir — un premier calcul l'enjambait) ; ▶ qui attend chaque sortie, ⏸
qui arrête. En ligne : la cellule de Lissajous, environ 56 ms par image
(calcul et figure), une quinzaine d'images par seconde. Le brouillon du
tutoriel mis à jour, vérifié intact avant (empreinte du texte). L'écran du
socle, ▶ en main, n'est pas éprouvé : il demande une session.
