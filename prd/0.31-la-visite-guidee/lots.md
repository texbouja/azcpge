# 0.31 — La visite guidée : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Bloc de fin :
`Chantier: 0.31`. Chaque lot est vu sur téléphone et sur poste, **pour
chaque rôle** (élève, professeur, direction), avant d'être dit livré.

## Lot 1 — le moteur selon les droits

**Se montre** : la visite d'un élève et celle d'un professeur n'ont pas les
mêmes étapes ; aucune n'attend une cible absente.

1. `TourStep` gagne `exige?: { ecran: string; action: string }` et
   `ecran?: 'poste' | 'telephone'`.
2. `getTourSteps` filtre avec la session SIS (`ecrans`) et la largeur.
3. Tests : un élève, un professeur, la direction — la liste attendue.

## Lot 2 — le SIS

1. `data-tour` sur le rail (SIS), les thèmes de la barre, les écrans du § 4.
2. Les étapes et leurs textes (fr, en).

## Lot 3 — le LMS

1. `data-tour` sur le rail (LMS), la barre (*Mes cours*, *Activités*),
   *Publier*.
2. Les étapes et leurs textes (fr, en).

## Lot 4 — l'accès

Selon les réponses du plan § 6.
