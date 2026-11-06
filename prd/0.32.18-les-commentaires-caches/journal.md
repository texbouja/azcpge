# Journal — 0.32.18

## 6 nov. 2026

**Contradiction** : `TexteDeMessage` passe par `markdownEnTiptap`, qui ne
connaît pas le HTML : `<!-- … -->` y devient du texte. markdown-it
(`html: true`) en fait un bloc HTML invisible ; cmarker (Typst) les ignore
(éprouvé : `<!-- … -->` absent du PDF). Mais un commentaire ouvert en ligne
et traversé d'une ligne vide n'est plus un commentaire pour markdown-it
(CommonMark : le HTML en ligne ne franchit pas un paragraphe).

**Contradiction** : `decouper` (`lib/sis/inclusions.ts`) lisait les
`![[…]]` à l'intérieur d'un commentaire : un fichier mis en commentaire
restait inclus — partagé, recadré, composé.

Retrait unique : `lib/sis/commentaires-html.ts` (`sansCommentaires`, code
clôturé et en ligne épargnés), appelé par `TexteDeMessage`, les trois
entrées de `rendu-markdown.ts` (après `sansSources`, qui garde son
traitement des repères `<!-- banque: … -->`) et `decouper`.

**Chemin écarté** : retirer les commentaires dans `markdownEnTiptap`. Elle
sert aussi à passer un texte Markdown dans l'éditeur riche : l'auteur y
perdrait ses commentaires en changeant d'éditeur.
