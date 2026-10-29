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

1. **Une source** : « les séances d'une personne, ou d'un groupe, sur une
   période » — `semaineDe` élargie, la même pour *Ma semaine* et pour le
   calendrier. Une seule définition de « ce qui me concerne ».
2. **Une base et un correctif** (§ 5) : le récurrent dans le calendrier de
   la classe, ce qui bouge à part ; Calendar les superpose.
3. **Tenu à jour par le calcul** : tout geste qui recalcule des séances
   (0.03.7, lot 3) sait quelles classes il touche ; il en déduit les
   calendriers touchés — la base, ou le seul correctif — et les republie
   après la réponse. Une republication de nuit rattrape. Une
   reprogrammation ponctuelle d'une colle ne touche que son correctif.
4. **`diffuseur@` rétabli, au plus juste** : le droit d'écrire ses propres
   calendriers et de les partager, rien d'autre ; aucun mot de passe ; le
   socle écrit en son nom par un jeton qu'il se signe, dans une tâche.
   Le besoin l'emporte sur la règle posée d'avance (« aucun compte de
   service ») : FOUNDATIONS se met à jour pour dire ce qui est, sans
   attendre.
5. **La reprise** : les calendriers figés de septembre chez `diffuseur@`
   (« Emploi du temps — Prénom NOM », « Emploi du temps — MP1 »…) sont
   remplacés par le calcul, selon ce que le § 5 retient.

## 4. Les arbitrages (Sadik, 29 oct.)

| qui | ce qu'il voit |
| --- | --- |
| **élève** | ses séances seulement : « leurs colles bougent, et c'est contre-intuitif de leur montrer des séances de colles figées qui ne les concernent pas » |
| **professeur, colleur** | son emploi du temps : ses cours, ses colles, ses simulations, ses DS — à jour à chaque geste |
| **direction, scolarité** | pas d'emploi du temps à eux (« ils travaillent aux heures de bureau ») : **tous les calendriers de classe**, pour contrôler le déroulement des cours ; les colles par créneau, heure et colleur ; **une classe se choisit dans la barre** |
| les **événements de l'Agenda** hors séances | plus tard : l'information est ailleurs |

## 5. Le modèle : une base et un correctif

Sadik : « On maintient ce qui est récurrent dans les calendriers des
classes, et on traite à part les événements dynamiques. Leurs données sont
agrégées ensuite dans le calendrier. Maintenir un emploi du temps par élève
impliquera un travail conséquent à chaque changement de programme. Appelle
ça un patch ou un diff si tu veux. »

- **La base — le calendrier de la classe** : ce qui est récurrent et vaut
  pour toute la classe (les cours). Il reste où il vit (le groupe de la
  classe) : ses élèves le voient, la scolarité et la direction aussi —
  c'est par lui qu'elles choisissent une classe.
- **Le correctif — les calendriers dynamiques** : ce qui bouge ou ne
  concerne qu'une partie de la classe (les colles d'un groupe, avec leurs
  reprogrammations ; les TP d'un groupe ; les simulations), à part, chez
  `diffuseur@`, partagés à qui ils concernent. Un changement ne réécrit
  que le correctif touché.
- **L'agrégation** : Calendar superpose la base et les correctifs de
  chacun ; personne ne recalcule un emploi du temps par personne.

Précisé avec Sadik (29 oct.) :

| qui | la base | le correctif |
| --- | --- | --- |
| **élève** | le calendrier de sa classe : les cours | « Colles — MP1 G7 » : les colles de **son groupe de colle**, partagé aux élèves du groupe ; ses TP par **groupe de TP** de la même façon ; **ses simulations à lui**, élève par élève (« les simulations se font élève par élève, mais leur fréquence est moins dense ») |
| **professeur, colleur** | « Cours — Prénom NOM » : ses cours | « Colles — Prénom NOM » : ses colles et ses simulations, **toutes classes confondues** (« un prof peut coller dans d'autres classes que la sienne ») |
| **direction, scolarité** | le calendrier de chaque classe | tous les correctifs de la classe : les colles par créneau et colleur (OK, Sadik) |

Un professeur ne s'abonne pas aux calendriers des groupes de colle qu'il
interroge : ils portent les colles des autres colleurs. Son correctif est
à lui.

## 6. Les lots

L'ordre protège ce qu'on voit aujourd'hui : les correctifs arrivent
**avant** que la base ne s'allège, pour qu'aucune colle ne disparaisse
d'un calendrier entre deux lots.

| lot | ce qui se montre |
| --- | --- |
| 1 — **la source** | une fonction : les séances d'une cible (la base d'une classe, un groupe de colle ou de TP, un élève, un professeur) sur une période, tirée du calcul unique ; *Ma semaine* inchangée à l'écran (éprouvé : zéro différence) |
| 2 — **`diffuseur@` rétabli** | ses droits au plus juste dans Stalwart (écrire et partager ses calendriers) ; le socle écrit en son nom ; FOUNDATIONS dit ce qui est ; un calendrier d'essai écrit, partagé, retiré |
| 3 — **les correctifs des élèves** | « Colles — MP1 G7 » et les groupes de TP, partagés aux élèves de chaque groupe ; les simulations par élève ; la scolarité et la direction en lecture ; éprouvé sur une classe, puis toutes |
| 4 — **les professeurs** | « Cours — Prénom NOM » et « Colles — Prénom NOM », partagés à chacun seul ; Sadik d'abord, comparé à son emploi du temps de septembre ; les calendriers figés de septembre retirés |
| 5 — **la base allégée, à jour à chaque geste** | le calendrier de classe ne garde que les cours ; tout geste republie après la réponse la base ou le seul correctif qu'il touche (prend la suite de 0.03.7, lot 3) ; la nuit en filet |
| 6 — **recette** | au téléphone et au bureau : un élève (ses colles seulement), un professeur qui colle hors de sa classe, un colleur extérieur, la scolarité qui choisit une classe ; une reprogrammation ponctuelle suivie jusqu'au calendrier |

## 7. Hors de ce chantier

- Le calendrier des concours blancs (0.03.3, § hors chantier).
- Les invitations iTIP.
