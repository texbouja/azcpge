# Journal — 0.22.15

## 6 nov. 2026

`changerDeMode` (`components/lms/lms-planche.tsx`) prend `convertir`
(`components/lms/editeur-de-texte.tsx`) au lieu d'effacer ; confirmation
`planche_vers_riche` si `!fidele` et contenu présent. `planche_perte`
retiré (plus employé).

Épreuve : `tiptapEnMarkdown(markdownEnTiptap(x))` est idempotent après le
premier passage ; la seule réécriture vue : `$$…$$` sur une ligne →
`$$` / formule / `$$` sur trois.
