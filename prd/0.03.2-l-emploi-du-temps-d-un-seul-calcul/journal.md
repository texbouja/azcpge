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

## 24 oct. 2026, suite

**Contradiction — une case sans retrait.** « Pour une période seulement »
corrigeait, mais *Retirer la règle* retirait encore toute la série. À 8 h 51,
sous `mouhtaj.hamza@`, deux règles de MP2 (lundi 8–12 h, Physique et SI) sont
parties en entier. *Retirer* suit désormais la case : pour une période, les
jours s'écartent et le calcul retire leurs séances ; le retrait complet passe
par l'aperçu.

**Question — réponses de Sadik (24 oct.).** Le conseil de classe ne dure que
quelques heures : retiré de l'Agenda et des emplois du temps ; il sera posé
en son temps par son propre geste. Le conseil T1 MPSI ouvert est une erreur de
manipulation : supprimé. La grille est à restaurer entière, la scolarité la
corrigera avec les nouvelles fonctions ; les TIPE se perdent (leur pose ne
respectait pas les périodes spéciales).

**Relevé — restauration de la grille.** Sauvegarde `avant-restauration-grille`.
Grille du 19 oct. (`avant-migration-2026-10-19T22-58-08Z`) chargée à part ;
écarts : 2 règles de MP2 manquantes, 3 TIPE en trop, 6 règles aux dates
écartées changées (le 26 oct.) ; 511 séances à reposer, 216 à retirer (aucune
n'avait servi : pas d'appel depuis le 19, semaine de vacances). La sauvegarde
portait encore la démonstration (4 règles, 100 séances), écartée. Après :
152 règles, 4 232 séances de règles, zéro écart, identifiants d'origine. Les
5 conseils, leurs 35 séances et le conseil ouvert supprimés.

**Contradiction — la grille restaurée n'est pas celle du calcul.** Elle
reporte les 338 séances des périodes spéciales que le nettoyage avait
retirées. Le premier geste sur une classe les retirera de nouveau ; l'aperçu
les comptera dans « Retirées ».

**Contradiction — un aperçu qui parlait de vacances pour un lundi.** Chaque
geste recalculait toute la classe, et remettait en règle au passage ce qui
traînait ailleurs dans l'année : le premier retrait du 26 oct. sur une
classe annonçait 45 séances « dont 44 en période spéciale », les suivants 1
(Sadik : « Pourquoi parler de périodes spéciales alors qu'elles sont en
dehors de la période désignée »). Un geste ne calcule plus que ce qu'il
désigne : sa règle, entre ses dates ; une période de l'Agenda, ses classes
entre ses dates. Le recalcul de toute l'année reste un geste à part
(`scripts/az/temps-recalculer-tout.ts`). Il reste 185 séances des MPSI dans
des périodes spéciales depuis la restauration.
