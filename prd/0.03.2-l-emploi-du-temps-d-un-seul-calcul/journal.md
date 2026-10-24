# 0.03.2 — Journal

## 24 oct. 2026

**Question — réponses de Sadik (24 oct.).** « Il faudra que le système
autorise ce genre d'opérations depuis son UX. » Conseil : laissé à la
scolarité (*Ne pas remplacer*). Concours blancs : pas de cours, leur
calendrier sera posé plus tard. Nettoyage : oui.

**Chemin écarté — marquer les séances remplacées.** Une colonne « remplacée
par » aurait demandé à chaque lecture de l'emploi du temps de l'écarter : le
défaut même de la démonstration (0.16.2). Le calcul les retire et les rend.

**Chemin écarté — deux cases seules.** Proposées le 24 oct. au matin ; trois
gestes écrivant chacun à sa façon, une case de plus n'aurait pas empêché
l'incident du 21 oct. (Sadik : « même sous cette forme ce n'est pas assez
solide »).

**Relevé — l'aperçu de tout (lot 4, à blanc).** Le calcul sur les neuf
classes ne pose ni ne corrige rien ; il retire 51 séances dans chaque MP,
22 en MPSI1 à 3, 119 en MPSI4 (des règles reposées sans dates écartées :
11 séances par semaine spéciale), et trouve un chevauchement : MP1, TIPE /
Français, lundi 14–16 h. Rien d'autre ne dérive.

**Contradiction — « a servi ».** La correction de règle ne gardait que
l'appel fait ou la séance détachée ; `cahier_entrees` est en `ON DELETE
RESTRICT` et `presences` en cascade : une absence posée sans appel validé
serait partie. Le calcul tient pour servie toute séance qui porte un appel,
une absence, une entrée du cahier, ou un détachement.

**Contradiction — les séances servies perdaient leur règle.** Corriger ou
retirer une règle mettait `regle_id` à vide sur ce qui avait servi : le jour
se repeuplait ensuite à côté (le 7 sept. de MP1). Le calcul garde le lien
quand il corrige, et tient aussi compte des orphelines de la même matière
sur le créneau.

**Relevé — lot 4, appliqué.** Sauvegarde `avant-nettoyage-du-temps` ; 338
séances retirées (MP : 51 chacune ; MPSI1–3 : 22 ; MPSI4 : 119), aucune
posée, aucune corrigée ; second passage : rien. Plus aucune séance de règle
dans une période spéciale. Les périodes intégrées avant 0143 portent
*Ne pas remplacer* (« DS Maths - MP » compris).
