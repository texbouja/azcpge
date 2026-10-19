# 0.32.6 — La lecture d'un document

Sadik, 10 oct. 2026 : dans *Publications*, la zone de lecture d'un
document respecte la mesure d'usage — un nombre de caractères par ligne
qui se lit sans fatigue ; et un document gagne une **table des
matières**, jusqu'aux titres `###`. Toujours visible à droite sur un
grand écran ; sur un petit, derrière un bouton, à droite de *Plein écran*.

## Tranché

- **La mesure** : 70 caractères environ (`72ch`), le texte centré ; les
  formules et images larges défilent dans leur bloc. Dans *Publications*
  seulement — l'éditeur garde toute la largeur de son panneau.
- **La table se calcule à la lecture**, depuis les titres du texte rendu
  — non à *Enregistrer*. Elle suit toujours le texte enregistré, et le
  document ne porte que ce que l'auteur a écrit (`AGENTS.md`, *Données et
  présentation*).
- **Grand écran** (≥ 1280 px) : la table occupe une colonne à droite, à
  elle son défilement ; le titre où l'on lit y est marqué. **Petit écran**
  : un bouton à droite de *Plein écran* l'ouvre ; choisir un titre la
  referme. En plein écran, la table suit.
- **En présentation**, la table s'efface : les diapositives ont leur
  pager.
- Un document sans titre n'a pas de table, ni de bouton.
- **Le style de la table** (Sadik, 19 oct., comme ReadTheDocs) : un filet
  vertical sur la hauteur de la liste seule, et non plus sur celle de la
  colonne ; le titre où l'on lit prend la couleur, son tronçon du filet
  avec lui ; un long titre passe à la ligne. La liseuse PDF partage la même
  liste (`components/lms/liste-de-titres.tsx`).

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | la mesure et la table | la largeur de lecture ; la table, colonne ou bouton ; au téléphone |
| 2 | la table à la façon de ReadTheDocs | le filet, le titre marqué ; la visionneuse et la liseuse PDF ; au téléphone |
| 3 | les couleurs de bordure | la règle `* { border-color }` de `globals.css` rangée dans `@layer base` : les classes de couleur de bordure reprennent effet, partout |
