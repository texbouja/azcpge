# 0.22.12 — Les grilles de colle

Sadik, 31 oct. 2026 :

> « Enregistrer ne fonctionne pas quand on modifie une grille d'évaluation
> de colles sous un compte de la Direction. Il s'est avéré que certaines
> matières ont plusieurs types de colle et ont donc plusieurs grilles.
> Permettre l'ajout d'une grille dans une même matière, et pour les
> matières qui ont plusieurs grilles, permettre dans l'*Évaluer* de *Mes
> colles* de choisir la grille. »

## 1. Pourquoi Enregistrer échoue

Une note de rubrique référence sa rubrique (`colles_evaluations_notes →
grille_colles`). Depuis la mise en service, les rubriques portent des
notes ; retirer l'une d'elles viole la clé, la transaction échoue, l'écran
dit « base injoignable ». Relevé du 31 oct. : la Direction voulait refaire
la grille de *Culture arabe et traduction*, dont les quatre rubriques
portent 31 évaluations.

## 2. Les arbitrages (Sadik, 31 oct.)

- « Les rubriques posées n'étaient pas précises, et ce sont les profs de la
  matière qui décident. » **Modifier une grille déjà employée en crée une
  nouvelle**, qui devient la grille par défaut ; l'ancienne demeure, et
  reste celle des colles qu'elle a notées. Les deux vivent à l'écran.
  Une grille que rien n'emploie se modifie en place.
- « Dès qu'une évaluation est close, il n'est plus possible de modifier la
  grille » : la grille d'une colle close ne change plus.
- La grille se choisit **par colle** — le type de colle est celui du
  créneau, pour tout le groupe ; la semaine précédente du même créneau
  propose son choix.

## 3. Le modèle

| table | ce qu'elle porte |
| --- | --- |
| `colles_grilles` (nouvelle) | une grille : l'année, la matière, un nom (facultatif : la grille unique d'une matière n'en a pas besoin), `par_defaut` — une seule par matière |
| `grille_colles` | ses rubriques, désormais rattachées à leur grille (`grille_id`) ; un libellé est unique **dans sa grille** |
| `colles_grilles_choisies` (nouvelle) | la grille d'une colle (créneau, semaine), posée à la première fiche enregistrée |

La grille d'une colle : son choix ; à défaut, celui de la semaine
précédente du créneau ; à défaut, la grille par défaut de la matière. Le
barème d'une colle notée est celui de **sa** grille (relevé, moyenne,
rapport).

Changer la grille d'une colle ouverte efface les notes déjà saisies — elles
appartiennent à l'autre grille — après confirmation.

## 4. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le modèle** | migration 0161 (additive) : les deux tables, `grille_id`, la reprise — une grille par matière, par défaut ; les colles déjà notées rattachées à leur grille |
| 2 — **plusieurs grilles, Enregistrer réparé** | *Paramètres › SIS* : les grilles d'une matière, Ajouter une grille, la grille par défaut ; modifier une grille employée en crée une nouvelle |
| 3 — **la grille d'une colle** | *Évaluer* : le choix de la grille quand la matière en a plusieurs, figé à la clôture ; rapports, relevé et moyennes au barème de la grille de chaque colle |
| 4 — **recette** | au bureau (Direction) et au téléphone (colleur) |

Ordre : la migration avant la bascule — l'ancien code la tolère (il lit les
rubriques sans leur grille).

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« bascule, recette au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
