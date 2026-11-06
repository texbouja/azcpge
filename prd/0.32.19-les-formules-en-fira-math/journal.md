# Journal — 0.32.19

## 6 nov. 2026

Fira Math v0.3.4 (15 oct. 2020, dernière publiée ; seule graisse
*Regular*), `FiraMath-Regular.otf` 179 840 octets, sha256
`2028cbd3dd4d8c0cf1608520eb4759956a83a67931d7b6d8e7c313520186e35b`,
depuis les publications GitHub `firamath/firamath` ; licence OFL 1.1
(`typst/polices/OFL-FiraMath.txt`). `typst fonts` la nomme « Fira Math ».

La règle se pose dans `composer` (`lib/sis/typst.ts`, `POLICE_DES_MATHS`),
en tête de toute source — rapport, planche, bulletin, `sourceDuDocument`,
composition, scan, imposition, extraits — plutôt que dans chaque gabarit :
`sourceDuDocument` et le bulletin n'ont pas d'entête commun.

**Chemin écarté** : un paquet du catalogue Typst pour Fira Math — un paquet
ne peut pas fournir de police au compilateur (`TYPST_FONT_PATHS` seul).

**Contradiction** (hors chantier, consignée) : mitex rend `\|X\|` en
`‖ X ‖`, deux symboles espacés, et non une norme ; déjà le cas avant.
