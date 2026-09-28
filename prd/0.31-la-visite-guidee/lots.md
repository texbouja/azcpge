# 0.31 — La visite guidée : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Bloc de fin :
`Chantier: 0.31`. Chaque lot est vu sur téléphone et sur poste, **pour
chaque rôle** (élève, professeur, direction), avant d'être dit livré.

## Lot 1 — le moteur selon les droits *(fait)*

**Se montre** : la visite d'un élève et celle d'un professeur n'ont pas les
mêmes étapes ; aucune n'attend une cible absente.

1. `TourStep` gagne `exige?: { ecran: string; action: string }` et
   `ecran?: 'poste' | 'telephone'`.
2. `getTourSteps` filtre avec la session SIS (`ecrans`) et la largeur.
3. Tests : un élève, un professeur, la direction — la liste attendue.

## Lot 2 — le SIS *(fait)*

1. `data-tour` sur le rail (SIS), les thèmes de la barre, les écrans du § 4.
2. Les étapes et leurs textes (fr, en).

## Lot 3 — le LMS *(fait)*

1. `data-tour` sur le rail (LMS), la barre (*Mes cours*, *Activités*),
   *Publier*.
2. Les étapes et leurs textes (fr, en).

## Lot 4 — l'accès *(fait)*

Livré (`6c4b00d1`, `b9fa5bc4`, `f9672ffb`, `18808a01`) : *Visite* dans le
menu du compte, `?` partout sur poste. **La visite est de poste** (journal,
28 sept. : au téléphone la bulle couvre ce qu'elle montre). Mesuré en ligne,
élève, professeur, direction : chaque étape paraît avec sa page, en 0,4 à
0,6 s ; Retour franchit une étape sans objet ; aucune bulle hors écran.
