# Journal — 0.03.7, les calendriers suivent

## 29 oct. 2026

**Question → réponse (Sadik)** : partager aux professeurs « le calendrier
de leurs classes » ; publication « automatique » ; les calendriers de
`diffuseur@` : « les retirer ».

**Contradiction — 0.03.3 a laissé la publication manuelle** (« Republier
les calendriers : le geste reste *Publier*, par la scolarité »), alors que
les colles se recalculent seules : les calendriers ont décroché sans que
personne le voie.

**Contradiction — le retrait de `diffuseur@` (0.03) a ôté aux professeurs
tout calendrier** : son remplaçant, le groupe de la classe, ne les compte
pas, par une décision juste (0.22 : pas de courrier de classe aux
professeurs). Le partage du seul calendrier rend ce que `diffuseur@`
donnait.

**Contradiction — le premier partage a buté sur la limite de débit.** Une
session par professeur à abonner, d'affilée : Stalwart a répondu 429, la
tâche s'est arrêtée après sept classes. Reprise à délai croissant.

**Chemin écarté — abonner les professeurs à leur calendrier partagé.** Les
104 abonnements ont été refusés (« not authorized to create, update or
destroy objects of this type ») : le rôle `User` de Stalwart, dont héritent
`tutor` et `eleve`, ne porte aucune permission d'écriture sur les
calendriers. Et l'abonnement est inutile : éprouvé sur
`recette.scolarite@`, un calendrier partagé en lecture, non abonné, paraît
dans la barre de Calendar sous son compte (« MP1@MPSTAR.MA › MP1 »),
cours et colles. Partage d'essai retiré. Le code d'abonnement est parti.

**Contradiction — `recette.scolarite@` n'avait pas l'écriture des
calendriers de classe** : `scripts/partager-les-calendriers.mjs` a ouvert
l'écriture aux comptes `staff` de septembre, une fois, et se connecte encore
en Basic sous `sisadmin@`, ce que 0.15 a fermé. À reprendre si un nouveau
compte de la scolarité doit publier.
