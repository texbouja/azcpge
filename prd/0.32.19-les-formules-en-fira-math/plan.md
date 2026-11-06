# 0.32.19 — Les formules en Fira Math

Sadik, 6 nov. 2026 : « Le texte étant en Fira Sans, j'aimerais que Typst
utilise FiraMath pour les maths, partout où l'export Typst en PDF est
utilisé. »

Les formules des PDF (rapports et planches de colle, bulletins, documents,
articles) étaient dans la police mathématique par défaut de Typst, d'un
dessin étranger au texte qui les entoure. Fira Math est le pendant
mathématique de Fira Sans : mêmes lettres, même graisse.

## Ce qui change

- **Toute formule d'un PDF composé par la plateforme est en Fira Math.**
- Un symbole que Fira Math n'a pas (les lettres calligraphiques 𝒮, ℳ…) se
  prend dans la police mathématique de Typst, plutôt que de manquer.
- L'écran ne change pas : il garde KaTeX.

Aucun paquet Typst n'est ajouté : un paquet ne peut pas apporter de police,
et une règle d'une ligne suffit. La police entre dans l'image, comme Fira
Sans ; rien ne se télécharge à la composition.

## État — livré le 6 nov. 2026

Livré tel que prévu. Vérifié sur un rapport chargé de formules (intégrale,
fraction, somme, coefficient binomial, limite, normes, ensembles) : Fira
Math embarquée, New Computer Modern Math pour les seules lettres
calligraphiques.

## Lot 2 — les normes (6 nov.)

Sadik l'avait vu : une norme `\|X\|` sortait « ‖ X ‖ », deux barres
espacées comme des opérateurs. Dans une formule, les `\|` (et `\Vert`)
vont désormais par paires : la première ouvre, la seconde ferme, et la
norme se serre contre son contenu, comme en LaTeX — elle s'étire même
autour d'une fraction. Un `\|` seul (« D₁ ‖ D₂ », est parallèle à) ne
change pas. Dans tous les PDF, puisque toutes les formules passent par le
même chemin.
