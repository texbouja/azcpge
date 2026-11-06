# Journal — 0.32.23

## 7 nov. 2026

`EditeurEnDeuxVolets` (`components/lms/editeur-en-deux-volets.tsx`) :
`EditeurMarkdown` + `VisionneuseMarkdown` ; l'aperçu lit une `SourceDeTexte`
(`creerSource`, recréée avec `cle`) — la visionneuse s'abonne et rend après
sa pause ; plein écran piloté, barre par `barreDans`.

`RichTextEditor` prend aussi `pleinEcran`, `onPleinEcran`, `barreDans` : la
barre extraite en variable, rendue par `createPortal` quand un emplacement
est donné ; piloté, l'éditeur ne se met pas lui-même en `fixed`.

Planche (`lms-planche.tsx`) : en plein écran, la racine en `fixed inset-0`,
l'emplacement de la barre en tête, le volet gauche ne garde que
`.editeur-de-la-planche` (`[&>*:not(.editeur-de-la-planche)]:hidden`), le
pied caché, un bouton Saisie/Aperçu sur téléphone.

**Contradiction** : `VisionneuseMarkdown` prend une `SourceDeTexte`, pas une
chaîne ; et elle exige le routeur de Next (banc d'essai : un
`AppRouterContext` factice).
