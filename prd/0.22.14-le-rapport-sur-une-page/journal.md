# Journal — 0.22.14

## 6 nov. 2026

Options ajoutées au paquet `@local/azcpge` (défauts inchangés, bulletin et
planche intacts) : `feuille(compacte:)` — logos 9 mm / 1,5 mm, centre 13 pt,
filet à 1 mm ; un `sous-titre` vide ne pose plus de ligne vide —
`zone(serre:, au-dessus:, coupable:)`.

Resserrement de l'énoncé par des règles portées dans le bloc `#[ … ]` du
rapport seul : `par.spacing` 0,7 em, titres 10 pt (0,9/0,45 em), équations
en bloc 0,55 em, listes 0,55 em.

**Contradiction** : la zone *Évaluation*, `breakable: true`, se coupait sur
un énoncé long — ses observations seules en tête de page 2. `coupable:
false` pour elle.

Les logos et le filigrane n'existent pas hors du conteneur (images hors du
dépôt) : les épreuves locales s'en passent ; la hauteur des logos se lit
dans le paquet.
