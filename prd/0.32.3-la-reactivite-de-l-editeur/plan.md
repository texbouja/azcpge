# 0.32.3 — La réactivité de l'éditeur

Sadik, 10 oct. 2026 : visuellement réussi, mais pas viable faute de
réactivité ; peut-être un autre choix de synchronisation React.

## Mesuré (10 oct.)

Un document de 156 lignes, 96 formules, 24 encadrés : **60 caractères en
7,4 s** — 120 ms par touche, 56 tâches longues (jusqu'à 159 ms). Et un
encadré déplié se repliait à la touche suivante.

La cause : chaque touche recomposait **tout** le rendu, sur-le-champ —
markdown-it, chaque formule par KaTeX, DOMPurify, le pliage — et React
remplaçait le HTML entier.

## Ce qui change

- **KaTeX en cache** : une formule inchangée ne se recompose pas ; seule
  celle qu'on écrit.
- **Le rendu suit le texte après une pause de frappe** (200 ms), non à
  chaque touche : la frappe n'attend plus jamais le rendu.
- **L'éditeur et la visionneuse sont mémoïsés** : une touche ne refait
  plus que ce qui dépend du texte.
- **Un encadré déplié le reste** d'un rendu à l'autre (par type et par
  rang dans le texte).

## Lots

| lot | |
| --- | --- |
| 1 | la frappe libérée du rendu |
