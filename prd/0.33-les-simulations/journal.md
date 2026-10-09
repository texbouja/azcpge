# 0.33 — journal

## 9 oct. 2026

**Question → réponse (Sadik).** Par niveau ; une heure ; le samedi 14 h est
une échéance, pas un gel ; le rapport est celui d'une colle.

**Chemin écarté — des tables à part pour les simulations.** Planches,
dépôt, évaluation et rapports retrouvent leur séance par
`seances.creneau_colle_id`, clé vers `colles_creneaux` (0056, `ON DELETE
SET NULL`). Des créneaux de simulation ailleurs obligeaient à dédoubler ce
chemin ou à lâcher la clé — et avec elle le relâchement des séances quand
un colloscope se réimporte. Le colloscope prend plutôt un niveau, sa
classe devenant facultative : six appels à reprendre, relevés par le
compilateur.

**Contradiction — le superstaff n'avait pas *Mes tâches*.** L'écran
n'était ouvert qu'aux professeurs et aux élèves (0106) : la tâche du
programme des simulations ne lui parvenait pas (404 à la recette).
L'écran lui est ouvert (0119). En chemin, la tâche comptait le calendrier
de la démonstration (« DÉMO ») parmi les niveaux réels : elle ne lit plus
que les niveaux qui ont des classes réelles.

**Contradiction — un colloscope a au moins une colonne** (0055,
`colloscopes_colonnes_check`). Celui des simulations n'a pas de rotation :
il en déclare une, formelle.

**Contradiction — des séances périmées chez le professeur** (Sadik, 9 oct.).
Programmées quand leurs créneaux étaient le lundi et le jeudi, deux
simulations y restaient après que les cartes les eurent déplacés au
vendredi : la carte ne reprenait que les séances à venir *à l'instant*, et
celles du lundi et du jeudi de la semaine étaient déjà passées. Le
programme, lui, était juste. Les deux séances ont été retirées (sauvegarde
prise d'abord) ; une carte reprend désormais les séances non tenues
depuis le lundi de la semaine en cours.

Le programme étant juste (Sadik), ses deux séances ont été reposées par le
chemin du calendrier (`affecter`), au vendredi 09/10, 18 h et 19 h : leur
retrait les avait ôtées aussi de *Mes simulations*, qui lit les séances.

**Contradiction — le professeur ne pouvait clore sa simulation** (Sadik,
9 oct.). Clore fait l'appel au passage ; l'appel le refusait (404) : un
colleur tient l'appel des cohortes de la série sur laquelle tourne son
colloscope (`colloscopes.serie_id`, `cohortesAnimees`), et le calendrier
des simulations n'en avait pas. Il tourne désormais sur la série
*Simulations <niveau>*, posée au premier groupe créé ; les calendriers MP
et ECS1 existants l'ont reçue à la main.

**Contradiction — une carte retirée emportait la simulation qu'on
évaluait** (Sadik, 9 oct., 22 h 49). En réorganisant les cartes du MP, le
superstaff a retiré celle du créneau de 19 h ; la règle de la veille
(« depuis le lundi de la semaine ») a retiré avec elle la séance tout juste
tenue, dont l'évaluation était en cours — le professeur ne pouvait plus
clore. Rétabli (sauvegarde d'abord) : l'évaluation et la planche de
l'élève rattachées au nouveau créneau de 19 h, la séance reposée par
`affecter`.

Désormais **un créneau qui a servi ne se retire plus** (séance commencée et
tenue, évaluation ou planche) : `creneau_servi`, on cesse de le programmer.
Et un changement de carte ne reprend que les séances non commencées, ou
celles de la semaine dont l'heure est passée sans qu'elles aient eu lieu.
