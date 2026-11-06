# Journal — 0.32.20

## 6 nov. 2026

**Contradiction** : les polices visibles par Typst (`TYPST_IGNORE_SYSTEM_FONTS`)
n'ont pas d'arabe — Fira Sans, Fira Math, Liberation, et celles de Typst ;
le repli tombait sur DejaVu Sans Mono. Ajoutée : Noto Sans Arabic v2.013
(publication `notofonts/arabic` du 15 oct. 2025, OFL), graisses Regular,
Medium, SemiBold, Bold, version *hinted*. `police` du paquet devient une
liste `("Fira Sans", "Noto Sans Arabic")`.

**Contradiction** : cmarker 0.1.10 rend un Markdown d'un seul tenant, sans
crochet par paragraphe. Le sens se pose donc avant lui :
`lib/sis/blocs-par-sens.ts` (blocs de premier niveau par `markdown-it`,
`map` de lignes ; `sensDuTexte` sur les lignes brutes ; blocs voisins de
même sens regroupés ; sans caractère RTL, une seule pièce, rien ne change).
`enPieces` (`lib/sis/planche.ts`) éclate chaque texte ; un bloc `rtl` se
rend dans `#[ #set text(dir: rtl, lang: "ar") … ]`.

**Contradiction** : en Typst, un `set` dans un `if` ne vaut que dans le
`if`. Les observations : `set text(dir: if b.rtl { rtl } else { auto })`.

**Chemin écarté** : une règle `show par` qui jugerait du sens en Typst —
il faudrait extraire le texte d'un contenu déjà composé, formules
comprises ; le socle a déjà `sensDuTexte`.

Appréciation en texte simple (bulletin) : `sens-de` dans le paquet, sur la
première lettre (`\p{L}`, puis `\p{Arabic}`/`\p{Hebrew}`).
