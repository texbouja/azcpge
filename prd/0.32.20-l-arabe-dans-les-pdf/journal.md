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

**Lot 2** : FiraGO 1.001 (`bBoxType/FiraGO`, commit
`5bbcb9d066ab563686ed1de1e6f62eec0148e82d`, `Fonts/FiraGO_TTF_1001`), OFL :
Regular, Italic, Medium, SemiBold, Bold, BoldItalic. sha256 :

```
ab720753c39073556260ebbaee7e7af89f9ca202a7c7abc257d935db590a1e35  typst/polices/FiraGO-Bold.ttf
51ad0da400568385e038ccb962a692f145dfbd9071d7fe5cb0903fd2a8912ccd  typst/polices/FiraGO-BoldItalic.ttf
36713ecac376845daa58738d2c2ba797cf6f6477b8c5bb4fa79721dc970e8081  typst/polices/FiraGO-Italic.ttf
5f753a48c7dff5b7af294e76624febb28c41071a5a65c0fd8a024ea9d1491e8a  typst/polices/FiraGO-Medium.ttf
495901c0c608ea265f4c31aa2a4c7a313e5cc2a3dd610da78a447fe8e07454a2  typst/polices/FiraGO-Regular.ttf
b47f1eaf02deaf16051a897f84f275326476306eb198f1cbceb5b1f5882021b1  typst/polices/FiraGO-SemiBold.ttf
```

**Contradiction** : FiraGO n'a pas de condensé ; `etroit` (stretch 75 %)
garde `FiraSansCondensed-SemiBold.ttf`, seul fichier « Fira Sans » restant
(`police-etroite = ("Fira Sans", "FiraGO")`). Retirés : Noto Sans Arabic
(lot 1), `FiraSans-{Regular,Italic,Medium,SemiBold}.ttf`. Éprouvé : un
rapport arabe et français n'embarque que FiraGO, Fira Math et Fira Sans
Condensed.
