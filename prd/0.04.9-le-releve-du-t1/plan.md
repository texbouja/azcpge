# 0.04.9 — Le relevé du T1

Sadik, 16 nov. 2026 : « Le dossier ~/releve contient les relevés des notes
de DS et de colles des évaluations à ce jour. Y figurent les notes déjà
importées dans la base, et certaines notes de colle ont fait le chemin
inverse. Pour les notes importées précédemment, il est possible d'avoir des
divergences : les notes des fichiers xlsx sont les plus actualisées et la
base doit en être le reflet. »

Une reprise de données, sans changement de code applicatif. Les scripts
vivent dans `scripts/az/` (`releve-t1-*.ts`, et `importer-etat-de-notes.ts`
du 22 oct.).

## Décisions de Sadik

- **DS rendus** : une copie qui diffère se corrige avec un motif, et l'élève
  est prévenu par courriel — le chemin de l'écran (`note-rendue.ts`).
- **DS manquants** : tout importer, sans rendre ; les devoirs absents de
  l'Agenda se créent. « Il n'y a pas de DS SI-Info » : un DS SI-Info (4 h)
  est deux DS, SI puis Info (2 h chacun), le même jour. TRAD = CAT. Les
  dates inconnues se devinent sur les autres classes : « ce qui est crucial,
  c'est la note ».
- **Colles** : « un recoupement avec le colloscope […] chaque note dans la
  séance correspondante, dans l'ordre où elles sont inscrites ». Une
  évaluation de la plateforme qui diffère du relevé reste au colleur.
- **ECS et simulations** : laissés de côté.

## Ce qui a été fait

1. **Devoirs** (`releve-t1-devoirs.ts`) : les trois « DS SI-Info » scindés
   (MP et MPSI le 3 oct., MPSI le 24 avr.) ; posés « DS Anglais — MPSI »
   (ven. 23 oct., 16 h) et « DS CAT — MP » (ven. 13 nov., 16 h, comme
   MPSI) ; devoirs publiés, événements laissés planifiés — le passé des
   emplois du temps ne se réécrit pas.
2. **DS non rendus** (`importer-etat-de-notes.ts`) : quatorze épreuves,
   fourchette aux extrêmes ramenés au barème (la note sur 20 du relevé).
3. **DS rendus** (`releve-t1-corrections.ts`) : 41 copies sur sept épreuves,
   dont les cinq de SAADI Nazih (MPSI1), absent de la base ; la fourchette de
   chimie MP passe de 11,60 à 11,80 (son meilleur élève corrigé).
4. **Colles** (`releve-t1-colles.ts`) : la k-ième note d'un élève dans une
   matière va à sa k-ième colle — les séances de son groupe et ses
   rattrapages, dans l'ordre ; une absence rattrapée ne compte qu'une place.
   2 505 notes et 27 absences sur 916 colles, une grille d'une rubrique
   « Note seule » (/20) par matière ; 883 colles closes, celles dont chaque
   élève a sa fiche ou son absence.

## Ce qui reste à la main

`~/releve/colles-a-reprendre.xlsx` (hors dépôt) : 122 lignes —
111 couples élève-matière où relevé et colloscope ne s'accordent pas,
7 notes sur des colles déjà évaluées sur la plateforme, et les
4 élèves (5 notes) dont l'évaluation de la plateforme diffère du relevé.
