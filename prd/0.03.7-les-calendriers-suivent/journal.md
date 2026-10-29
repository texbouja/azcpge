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

**Question → réponse (Sadik), après la mise en ligne du lot 2** : « Le
résultat n'est pas du tout ce qui est attendu. Un prof ne doit voir dans
son calendrier que les séances qui le concernent. Il voit maintenant les
emplois du temps des classes dans leur intégralité. diffuseur@ continue à
être le détenteur de mon emploi du temps (boujaida.sadik@) : si je le
décoche, mon emploi du temps (le seul qui ne montre que mes séances)
disparaît. diffuseur@ remplissait bien son rôle pour mon emploi du temps ;
s'il faut le retirer, il faut offrir le même service : mon emploi du temps
uniquement. À la base ma demande était de faire la même chose pour mes
colles, rien de plus. »

**Chemin écarté — partager aux professeurs le calendrier de leurs
classes (lot 2).** Défait le soir même : les lectures des 9 calendriers de
classe retirées (8 à 14 par classe), seules restent les trois écritures de
la scolarité ; les commits du lot 2 annulés, la tâche de nuit avec eux.
L'agent avait lu la question à travers l'architecture (le calendrier de la
classe) au lieu de la demande (les colles du colleur, comme son emploi du
temps) ; et `diffuseur@` n'était pas un vestige, mais le porteur de
l'emploi du temps de chaque professeur.
