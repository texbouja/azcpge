# Journal — 0.32.22

## 6 nov. 2026

`BarreDOutils` (`components/lms/editeur-markdown.tsx`) : outils en
`flex-nowrap overflow-x-auto`, grappe fixe à droite (plein écran, chevron) ;
repli en `localStorage` (`md-barre-repliee`), lecture et écriture sous
`try`. Plein écran : piloté par l'écran parent (`pleinEcran`,
`onPleinEcran`) — l'écran d'un document met en `fixed inset-0` le bloc
onglets + éditeur + aperçu, et ajoute une croix près des onglets (sur
téléphone, l'aperçu actif cache l'éditeur et sa croix) ; sans pilote,
l'éditeur passe seul en plein écran. Échap ferme, sauf panneau de recherche
ouvert.

**Contradiction** : en `font-size: 0.7em`, le numéro se calait en haut de
sa ligne, plus haut que le texte : `padding-top: 0.38em`.

Épreuve hors application : l'éditeur réel compilé par esbuild avec ses
messages, la feuille de style servie en ligne, Chromium à 412 px.

**Lot 3.** `RichTextEditor` (`components/email/rich-text-editor.tsx`) :
barre en deux étages (outils en `overflow-x-auto`, grappe de droite).
**Contradiction** : ses cinq menus étaient en `absolute` dans la barre ; un
conteneur qui défile (`overflow-x: auto` force `overflow-y`) les coupe —
passés en `fixed`, posés par `sousLeBouton(ref)` (rect du bouton, bornés à
l'écran). Plein écran : `avecPleinEcran`, interne à l'éditeur, Échap le
ferme ; activé dans `editeur-de-texte`, `lms-editeur`, `lms-planche`.

`EditeurMarkdown.barreDans` : en plein écran, la barre se rend par
`createPortal` dans un emplacement de `lms-editeur` au-dessus de la grille
des deux volets.
