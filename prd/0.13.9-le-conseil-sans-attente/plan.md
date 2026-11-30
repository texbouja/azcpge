# 0.13.9 — Le conseil sans attente

Sadik, 29 nov. 2026 : « Une conséquence prévisible vu les dernières
implémentations (calcul côté serveur) : la lenteur de chargement des
pages. Pendant un conseil de classe ce serait très gênant. Examine les
optimisations possibles. » Puis : « Vas-y selon tes recommandations. »

## Ce qui était

Le conseil de MP mettait **4,1 s** à se charger, celui de MPSI 3,6 s ;
la grille des moyennes de toutes les classes, 4,1 s. La cause :

- chaque colonne « Colle » (22 au T1) relisait **séparément** les colles
  de ses élèves et, pour les biais des colleurs (0.22.20), **toutes** les
  colles de l'année — 0,4 s de travail fait 22 fois ;
- le conseil calculait les grilles de **toutes** les classes, ECS
  compris, pour n'en garder que son niveau ;
- deux recherches quadratiques : la moyenne posée par la direction, et
  les classes qu'une épreuve concerne.

Le même calcul sert la grille des moyennes, les bulletins, le suivi, les
rangs et le gel.

## Ce qu'on fait

- **Les colles se lisent une fois par calcul** : `grillesDesMoyennes`
  charge les colles et les biais de tous ses élèves en un appel ; chaque
  colonne « Colle » y puise (`notesDuDevoirColles(…, lu)`).
- **Le conseil ne calcule que ses classes** (`classeIds`) — vue vivante,
  problèmes de gel, gel. L'échelle d'une épreuve reste celle de toutes ses
  copies (règle 4) : seules les grilles des autres classes ne se
  calculent pas.
- **Les recherches se font par table** : moyenne posée, classes notées.
- **Relevés de colles s'ouvre sur le trimestre du jour** ; « Année »
  reste au menu. La case de la moyenne posée (0.13.8) n'existe que sur
  un trimestre : l'écran s'ouvrait sur la seule vue où elle manquait.

- **Le relevé de l'écrit et le bulletin** (Sadik, 30 nov. : « Relevés de
  l'écrit souffre du même problème ») : les colles de l'année se lisent une
  fois pour les biais et pour les élèves (`collesDesEleves`) ; la fiche
  d'un élève ne calcule que sa classe (`suiviDesEleves`), ses rangs que son
  niveau (`lireLesRangs(…, niveau)`) ; le relevé d'un professeur, que ses
  classes.

Écarté : garder les biais en mémoire d'une requête à l'autre (voir le
journal).

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **le conseil sans attente** | conseil MP 4,1 s → 0,43 s, MPSI 3,6 s → 0,36 s ; grille de toutes les classes 4,1 s → 0,63 s ; résultats identiques à l'octet |
| 2 — **le trimestre du jour** | *Relevés de colles* s'ouvre sur le trimestre en cours |
| 3 — **le relevé de l'écrit** | *Par matière* 0,74 s → 0,49 s (professeur 1,02 → 0,56) ; *Par élève* 1,32 s → 0,87 s (professeur 1,28 → 0,75) ; résultats identiques |

## Vérification

Avant et après, sur la base réelle : toutes les grilles, la vue vivante
des deux conseils du T1 et leurs problèmes de gel, sérialisés et comparés
— identiques.
