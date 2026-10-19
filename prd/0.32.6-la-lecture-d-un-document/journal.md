# 0.32.6 — journal

## 10 oct. 2026

**Chemin écarté** : la table créée par *Enregistrer* (Sadik laissait le choix). Écrite dans le document ou à côté, elle serait une donnée recopiée du texte (`AGENTS.md`, *Données et présentation*), et fausse dès qu'on enregistre ailleurs que dans l'éditeur. Calculée à la lecture, depuis les titres rendus.

**Relevé** (recette en ligne, élève DÉMO, document de trois chapitres, `##`, `###` et `####`) : 1600 px — la table à gauche, 15 titres, aucun `####` ; la mesure, 576 px pour 15 px de corps (~72 caractères). Un clic sur *Section 3.2*, proche de la fin, marquait *Chapitre 3* : la fin du texte ne monte pas jusqu'en haut de la zone — le titre choisi tient désormais le temps du défilement, et tout en bas le dernier visible l'emporte. 390 px — la colonne cachée, le bouton à droite de *Plein écran* ouvre la table, un choix la referme. Publication, dossier et document de recette détruits.

**Contradiction** : le plan plaçait la table à gauche, comme Sadik l'avait d'abord demandé ; il la veut à droite, sur tous les écrans — la barre latérale de l'application tient déjà la gauche. Plan corrigé.

## 19 oct. 2026

**Contradiction** : `app/globals.css` (hérité de Bulwark) pose
`* { border-color: var(--color-border) }` hors de toute couche CSS ; elle
l'emporte sur toute couleur de bordure de Tailwind (`border-primary`,
`border-transparent`…), qui vit dans la couche `utilities`. Partout dans
l'application, ces classes ne font rien. Le tronçon marqué de la table passe
par `border-primary!`. Ranger la règle dans `@layer base` rendrait leur
couleur à toutes ces bordures : un changement d'aspect sur bien des écrans,
à décider à part.

**Relevé** (banc local : la liste rendue par React, le CSS du socle compilé
par Tailwind) : bureau, clair et sombre — le filet sur la hauteur de la liste,
le titre marqué et son tronçon à la couleur `primary`, un long titre sur deux
lignes ; 390 px — la table flottante, même rendu. Non éprouvé en ligne.
