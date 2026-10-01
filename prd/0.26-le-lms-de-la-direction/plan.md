# 0.26 — Le LMS de la direction

Sadik, 1ᵉʳ oct. : refaire le LMS du superStaff pour qu'il se tienne sans
connaître les matières enseignées. La direction ne lit pas un cours : elle
**compare** — les maths de toutes les MPSI, la semaine d'une classe, ce qui
n'avance pas.

## 1. Ce qui change

| aujourd'hui | désormais |
| --- | --- |
| une entrée par classe dans la barre, l'écran de la classe en cartes de matières, un cours à ouvrir | **un seul écran *Cours*** : une **section par cours** (matière · classe), tous les cours à l'écran |
| la dernière publication sur la carte, le compte du cahier | ce qui s'est fait **sur une période** |

## 2. L'écran

- **En tête, le temps** : jour, semaine, mois, trimestre ; la période en
  cours par défaut, `←` `→` pour la précédente et la suivante.
- **Un seul champ de filtre, à critères cumulables** — matière, niveau,
  classe, enseignant. On tape, il propose les valeurs connues avec leur
  critère ; chaque choix devient une étiquette. Deux critères différents se
  cumulent (*maths* et *MPSI* : les maths des MPSI) ; deux valeurs d'un même
  critère s'additionnent (*maths* et *physique*).
- **Deux onglets** : *Publications* et *Cahier*.
  - *Publications* : par cours, celles de la période — titre, catégorie,
    jour ; le toucher ouvre la publication.
  - *Cahier* : par cours, les séances de la période — le jour et les
    notions du programme ; le toucher montre *Détails et Travaux* et les
    pièces. Le compte des séances sans entrée, en donnée.
- **Un cours sans rien sur la période garde sa section**, vide : pour la
  direction, c'est l'information.

## 3. Ce qui disparaît

Les entrées par classe de la barre, l'écran de la classe et ses cartes : la
barre de la direction porte *Cours*, puis *Activités* et *Archives*.

## 4. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la route | une période, tous les cours : leurs enseignants, leurs publications, leurs séances et leur cahier |
| 2 — l'écran | le temps, le filtre, les onglets, les sections |
| 3 — la barre | *Cours* seul ; les pages de classe et les cartes retirées |
| 4 — recette | la direction, téléphone et poste |

## 5. Tranché (Sadik, 1ᵉʳ oct.)

1. La période en cours, et navigable.
2. Un cours vide sur la période garde sa section.
3. L'essentiel à l'écran, le détail au toucher.
4. Les écrans d'aujourd'hui sont remplacés.

## 6. Recette (1ᵉʳ oct., en ligne)

Un superStaff jetable, créé par sisadmin@ puis détruit par son id ; téléphone
(iPhone 13) et poste (1400 px).

| contrôle | téléphone | poste |
| --- | --- | --- |
| l'entrée du LMS ouvre *Cours* seul, 69 sections | ✓ | ✓ |
| aucun débordement horizontal | ✓ | ✓ |
| filtre « Maths » + « MPSI » → MPSI1, MPSI2, MPSI3 | ✓ | ✓ |
| *Mois*, puis ← : octobre → septembre 2026 | ✓ | ✓ |
| onglet *Cahier* : séances faites, sans entrée | ✓ | ✓ |
| la barre porte *Cours*, plus aucune classe | ✓ | ✓ |
