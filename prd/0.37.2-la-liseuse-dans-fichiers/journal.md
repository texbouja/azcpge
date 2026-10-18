# Journal — 0.37.2

## 18 oct. 2026

**Contradiction — les liens d'un PDF glissent vers le bas** (Sadik : les
numéros de question d'un sujet, liens vers leur solution, sont bien détourés
en haut de page, décalés plus bas). Mesuré dans la liseuse reconstituée hors
de l'application, avec la CSS du site : sur un PDF « téléphone », le canevas
fait 332 × 604 px, le calque des liens 350 × 622 — les 18 px de la bordure
de `.page` (9 px de chaque côté). pdf.js la suppose en `content-box` ; le
`border-box` universel de Tailwind la mange dans la page, le dessin rétrécit
de 5 %, et l'écart croît avec la hauteur. Rendue en `content-box`, la page
et son calque coïncident (350 × 622).
