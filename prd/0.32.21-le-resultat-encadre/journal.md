# Journal — 0.32.21

## 6 nov. 2026

**Écran** : règles `.callout[data-callout="important"]` (`editeur.css`) —
`border: 1px solid var(--callout)`, fond transparent ; étiquette, icône et
chevron masqués.

**Contradiction** : sans titre d'auteur, `markdown-it-obsidian-callouts`
écrit le nom du type dans `.callout-title-inner` (« Important »), et ne
reporte pas `data-callout-title` dans le HTML. Le rendu de `callout_open`
(enveloppé pour le sens d'écriture, 0.32.16) ajoute `data-sans-titre` quand
le jeton n'a pas de titre ; la règle masque alors tout le titre.

**PDF** : `encadresPourTypst` change `> [!important]` (au premier niveau) en
`<encadre>` … `</encadre>`, le préfixe `>` ôté ; cmarker l'interprète par
`html: html-du-centre` (déclaré dans `entete`, `lib/sis/planche.ts`) :
`block(stroke: 0.6pt + rgb("#16a34a"), radius: 1mm)`. Éprouvé : le Markdown
et les formules à l'intérieur d'un élément HTML de cmarker se composent.
