# 0.33.2 — Le programme par élève

Sadik, 26 oct. 2026, sur le *Programme* des simulations :

> - La liste déroulante des élèves avait son avantage. J'aimerais mixer les
>   deux : on conserve le champ de recherche, mais un chevron à l'extrémité
>   droite du champ ouvre la liste déroulante avec la même présentation que
>   celle d'avant. Le nombre de simulations effectuées reste dans les deux
>   listes.
> - Deux vues : *Par créneau* et *Par élève* (des onglets comme dans
>   colles). *Par créneau* reprend la présentation actuelle. *Par élève*
>   montre la liste des élèves rangés par classe, un par ligne, avec sur la
>   ligne le nombre de simulations par matière (0 ne s'affiche pas) et au
>   bout de la ligne un sélecteur qui l'affecte à un créneau (avec un prof).
>   Les données sont celles cumulées jusqu'à la semaine en cours, quelle que
>   soit la semaine sélectionnée. Le nom de l'examinateur suit par contre la
>   semaine. Il est figé si la simulation a eu lieu, modifiable pour les
>   semaines à venir. Un champ de filtrage en haut par nom d'élève.

## 1. Ce qui est

- Le *Programme* liste les créneaux de la semaine ; chacun prend son élève
  par un champ à complétion, validé par ✓ ou Entrée (0.03.5).
- Le nombre de simulations d'un élève compte toutes ses simulations
  programmées, passées et à venir.

## 2. Ce qu'on fait

1. **Le champ et la liste** : au bout du champ, un chevron ouvre la liste
   déroulante d'avant — les élèves par classe, « Nom (n) ». Un élève choisi
   dans la liste se valide comme un élève choisi par la frappe.
2. **Deux onglets**, *Par créneau* (l'écran actuel) et *Par élève*.
3. ***Par élève*** : les élèves par classe, un par ligne ; le nombre de
   ses simulations par matière, **jusqu'à la semaine en cours** (comprise),
   quelle que soit la semaine regardée — une matière sans simulation ne
   s'affiche pas. Au bout, un sélecteur : les créneaux libres de la semaine
   regardée, « jour heure · matière · professeur ». Le choisir l'affecte,
   avec l'aperçu de ce que l'élève a déjà à cette heure ; le vider retire sa
   simulation, après confirmation. Une simulation passée est figée : son
   créneau s'affiche, sans sélecteur. Un champ filtre par nom.

## 3. À trancher

1. **Deux simulations la même semaine** (rare : un élève vu deux fois) :
   *Recommandé* : la ligne montre un sélecteur par simulation ; en ajouter
   une seconde se fait par *Par créneau*.
2. **« A eu lieu »** : l'heure de la simulation est passée, ou son appel
   est fait. *Recommandé* : oui, les deux.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | le chevron ; les onglets ; la vue *Par élève* et ses nombres par matière |
| 2 | bascule ; recette sur téléphone |
| 3 | la liste du chevron s'ouvre vers la gauche, dans l'écran (Sadik, 26 oct.) |
| 4 | une simulation a eu lieu quand son rapport est remis ; absent, l'élève ne la compte pas (Sadik, 26 oct.) |
| 5 | le compte en paire, « 2P · 3A » : passées et à venir, toute l'année (Sadik, 26 oct.) |

## 5. Ce qui fait qu'une simulation a eu lieu (lot 4)

Sadik, 26 oct. : « Une simulation a eu lieu quand son rapport est remis. En
cas d'absence, elle ne compte pas. »

- **Les nombres** — par matière dans *Par élève*, « (n) » dans les deux
  listes — ne comptent que les simulations dont le rapport est remis, et
  où l'élève était présent.
- **Figée** : une simulation l'est quand son rapport est remis, plus dès
  que son heure est passée. L'appel fait sans rapport, elle ne se modifie
  pas non plus (la plateforme le refuse) : son sélecteur reste grisé.

## 6. Le compte en paire (lot 5)

Sadik, 26 oct. : une simulation se compte dès qu'elle est programmée — la
direction programme plusieurs semaines d'avance —, et « on réconcilie les
deux en affichant une paire, 2P · 3A : deux passées, trois à venir ».

- **P** : le rapport remis, l'élève présent ; **A** : programmée, sans
  rapport encore. Une absence ne compte ni d'un côté ni de l'autre.
- **Toute l'année**, quelle que soit la semaine regardée : la limite « jusqu'à
  la semaine en cours » du § 2 tombe.
- Partout où le nombre paraissait : par matière dans *Par élève*, et entre
  parenthèses dans les deux listes. Une moitié nulle ne s'écrit pas.
- Une simulation qui ne se tient pas reste à venir tant que la direction ne
  la retire pas du programme.
