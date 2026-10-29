# 0.03.8 — Le calendrier de chacun

Refactorisation du temps. Sadik, 29 oct. 2026, après 0.03.7 :

> « Il suffit d'adopter un point de vue externe : que doit voir un membre
> dans son calendrier. C'est à la logique de l'implémentation de
> s'adapter. S'il le faut, lance un tout nouveau chantier de
> refactorisation du temps qui capitalise sur la fonction unique de calcul
> du temps. C'est de là que viennent les problèmes. Le chantier qui l'a
> mis en place n'a pas pris en compte toutes les incidences que son
> introduction implique. »

Et sur le contenu :

- « j'aimerais continuer à voir mon emploi du temps » ;
- « il s'y ajoute mes colles selon le même principe » ;
- « la nouvelle méthode centralisée de calcul du temps doit rester, et
  c'est l'ancien système de diffuseur@ qui doit s'y adapter. Le calendrier
  ne doit montrer que les séances réellement programmées (cours, colles,
  simulation, DS…), se mettre à jour quand une reprogrammation ponctuelle
  est effectuée. »
- Le porteur : **`diffuseur@`, rétabli** (Sadik, 29 oct.).

## 1. Le principe

**Ce qu'un membre voit dans Calendar, c'est son temps à lui** : les
séances réellement programmées qui le concernent — rien de plus, rien de
moins —, à jour à chaque geste. L'implémentation s'en déduit.

Le socle sait déjà dire ce temps-là : **_Ma semaine_** (`semaineDe`,
`lib/sis/ma-semaine-en-base.ts`) compose, pour une personne et une
semaine, les cours de ses affectations ou de ses remplacements, ses
colles de colleur, ses encadrements TIPE, les DS de ses matières, les
événements de l'Agenda. **Le calendrier de chacun en est la projection
sur l'année**, par la fonction unique du calcul du temps (0.03.2, 0.03.3).

## 2. Ce que voit chacun aujourd'hui (relevé du 29 oct.)

| qui | ce qu'il voit dans Calendar | ce qui ne va pas |
| --- | --- | --- |
| un **professeur** | « Emploi du temps — Prénom NOM », porté par `diffuseur@`, partagé à lui seul : chez Sadik, 126 séances, environ six par semaine jusqu'en mars, vacances exclues | **écrit une fois, le 15 septembre**, par le SIS d'avant 0.03 : aucun événement n'a été mis à jour depuis (horodatage `updated` relevé). Aucune colle, aucune simulation. Un changement d'emploi du temps n'y arrive pas |
| un **colleur extérieur** | rien | — |
| un **élève** | le calendrier du groupe de sa classe (`mp1@`…), republié à chaque geste depuis 0.03.7 | **toute la classe** : les colles des dix groupes, les TP des autres groupes — pas seulement les siennes |
| la **scolarité** | les calendriers de classe, en écriture (partage de septembre) | `recette.scolarite@` et tout compte venu après septembre n'y sont pas |

**`diffuseur@` aujourd'hui** : un compte de Stalwart sans mot de passe
(retiré en 0.15), dont le rôle (`User`) n'a aucune écriture de calendrier ;
`sisadmin@` ne l'atteint pas. Personne ne peut plus écrire ses
calendriers. Ses calendriers de classe (« Emploi du temps — MP1 »,
« Travaux pratiques — MP1 G1 », « Centre ») datent de la même écriture.

**Pourquoi c'est arrivé** : 0.03 a retiré `diffuseur@` (« chacun publie
en son nom ») sans reprendre l'emploi du temps des professeurs ; 0.03.2 et
0.03.3 ont centralisé le calcul des séances et des colles sans en déduire
les calendriers. Les deux décisions étaient justes pour ce qu'elles
visaient ; aucune ne regardait ce que voit un membre.

## 3. La cible

1. **Une source** : « les séances d'une personne, sur une période » —
   `semaineDe` élargie à une période, la même pour *Ma semaine* et pour le
   calendrier. Une seule définition de « ce qui me concerne ».
2. **Un calendrier par personne**, « Emploi du temps — Prénom NOM »,
   porté par `diffuseur@`, partagé **à elle seule**, en lecture. Ses
   événements : les séances réellement programmées, une par séance,
   identifiées par la séance (ce que faisait `diffuseur@`, uid `seance…`).
3. **Tenu à jour par le calcul** : tout geste qui recalcule des séances
   (0.03.7, lot 3) sait quelles classes il touche ; il en déduit les
   **personnes** touchées (leurs professeurs, colleurs, élèves) et
   republie leurs calendriers, après la réponse. Une republication de nuit
   rattrape. Une reprogrammation ponctuelle d'une colle touche son colleur
   et son groupe, eux seuls.
4. **`diffuseur@` rétabli, au plus juste** : le droit d'écrire ses propres
   calendriers et de les partager, rien d'autre ; aucun mot de passe ; le
   socle écrit en son nom par un jeton qu'il se signe, dans une tâche.
   Le besoin l'emporte sur la règle posée d'avance (« aucun compte de
   service ») : FOUNDATIONS se met à jour pour dire ce qui est, sans
   attendre.
5. **La reprise** : les 126 séances figées de chaque professeur sont
   remplacées par le calcul ; les calendriers de classe de `diffuseur@`
   (« Emploi du temps — MP1 »…) se retirent quand plus rien n'en dépend.

## 4. Les arbitrages (Sadik, 29 oct.)

| qui | ce qu'il voit |
| --- | --- |
| **professeur, colleur** | son emploi du temps : ses cours, ses colles, ses simulations, ses DS — à jour à chaque geste |
| **élève** | **le sien aussi** : « leurs colles bougent, et c'est contre-intuitif de leur montrer des séances de colles figées qui ne les concernent pas » — ses cours, les colles et les TP de **ses** groupes |
| **direction, scolarité** | pas d'emploi du temps à eux (« ils travaillent aux heures de bureau ») : **tous les calendriers de classe**, pour contrôler le déroulement des cours. Les colles s'y lisent par créneau, heure et colleur. **Une classe se choisit dans la barre** de Calendar |
| les **calendriers de classe** | le moyen pour la scolarité et la direction de choisir une classe |
| les **événements de l'Agenda** hors séances (conseils, échéances TIPE) | plus tard : l'information est ailleurs |

**Conséquence : les calendriers de classe quittent les groupes.** Un élève
est membre du groupe de sa classe (`mp1@`), et un membre voit d'office les
calendriers de son groupe : tant que le calendrier de classe y vit,
l'élève voit les colles des dix groupes. Les calendriers de classe passent
donc chez **`diffuseur@`** (« Classe — MP1 »), partagés à la scolarité et à
la direction seules ; ceux des groupes se vident. `diffuseur@` devient le
seul publicateur du temps : un calendrier par personne, un par classe.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la source** | « les séances d'une personne sur une période », partagée par *Ma semaine* et le calendrier ; *Ma semaine* inchangée à l'écran (éprouvé : zéro différence) |
| 2 — **`diffuseur@` rétabli** | ses droits au plus juste (Stalwart) ; FOUNDATIONS dit ce qui est ; un calendrier d'essai écrit et partagé, puis retiré |
| 3 — **le calendrier d'une personne** | Sadik d'abord : son emploi du temps recalculé, colles comprises, comparé aux 126 séances figées ; puis un élève |
| 4 — **tout le monde** | professeurs, colleurs, élèves ; les calendriers de classe chez `diffuseur@`, partagés à la scolarité et à la direction ; ceux des groupes vidés |
| 5 — **à jour à chaque geste** | les personnes et les classes touchées republiées après la réponse (prend la suite de 0.03.7, lot 3) ; la nuit en filet |
| 6 — **la reprise et la recette** | les calendriers figés de septembre remplacés ; recette au téléphone et au bureau : un professeur, un colleur extérieur, un élève, la scolarité qui choisit une classe |

## 6. Hors de ce chantier

- Le calendrier des concours blancs (0.03.3, § hors chantier).
- Les invitations iTIP.
