# Journal — 0.22.16

## 9 nov. 2026

**Question — réponse** (Sadik) : annuler avec ou sans les courriels de
l'onglet *Semaine* (un par colle, à son colleur et à son groupe) — « sans
courriel par colle ». Les rattrapages par groupe entier, ou des élèves
nommés — « ajouter les élèves nommés ».

**Chemin écarté — retirer la semaine par une période qui interrompt**
(comme des vacances) : elle aurait ôté aussi les cours, et décalé la
rotation de toutes les semaines suivantes.

**Contradiction — deux professeurs s'écrivent autrement dans le PDF** :
« HMAIRROU » (en base HMAIROU), « TIGHOUART » (TIGHIOUART) ; « Arabe » est
la matière CAT.

**Fait le 9 nov.** (scripts temporaires, au nom de sisadmin@, tracés « à la
demande de Sadik, par l'agent ») :

- 120 colles annulées (semaine du 9 nov., MP et MPSI) ; 15 passées ou
  servies à 12 h 41, laissées.
- 89 rattrapages, 159 élèves nommés, publiés sans courriel ; relancé, rien
  ne se double.
- 30 simulations placées sur les créneaux de leurs colleurs, dans la salle
  et à l'heure du PDF (séances reprises à la main) ; deux déplacées de jeudi
  à vendredi (Mme KASKOUS, 16 h et 17 h).
- Calendriers republiés (classes, groupes, professeurs).

**Contradiction — les salles du PDF diffèrent souvent de celles des
créneaux de simulation** : la séance de la semaine prend celle du PDF ; le
créneau garde la sienne.

**Contradiction — « je ne vois mes rattrapages ni dans Mes colles ni dans
Emploi du temps »** (Sadik, 9 nov.). L'import avait publié les rattrapages
en base, sans passer par la publication, qui seule pose leurs séances
(`poserLeRattrapage`) : sans séance, ni emploi du temps, ni *Mes colles*,
ni *Mes tâches*. Et ces séances-là n'avaient pas de créneau : planches et
évaluation n'avaient où se ranger ; et le recalcul du colloscope d'une
classe les aurait retirées (il prenait toute séance `colle`). Corrigé : la
séance porte le rattrapage pour créneau ; les élèves nommés ont la leur,
leur groupe formé pour elle (série « Rattrapages », hors des classes) ; le
recalcul ignore ce qui vient d'une période.

**Contradiction — la séance ne peut prendre le rattrapage pour créneau** :
`seances.creneau_colle_id` est une clé vers `colles_creneaux` (0056), que
le schéma Drizzle ne dit pas. Un rattrapage a donc un vrai créneau, de même
identifiant que lui, dans un colloscope « rattrapage » de sa classe, que
rien n'intègre (migration 0180 élargit la nature).

**Contradiction — une série de cohortes est une partition**
(`cohortes_membres_partition`) : un élève n'y a qu'un groupe. Une série par
rattrapage. Les neuf groupes d'un premier essai, dans une série commune,
retirés — rien ne les désignait.

**Fait** : les séances des 89 rattrapages posées ; *Mes colles* de Sadik,
semaine du 9 nov., montre ses rattrapages et leurs élèves.

**Contradiction — les MPSI n'étaient pas à annuler** (Sadik, 9 nov. :
« Une erreur est venue de mon prompt aussi […] Seules les colles des MP
sont annulées et remplacées par des rattrapages »). Les 67 colles MPSI
annulées sont rétablies par le même geste (*rétablir* de l'onglet
*Semaine*), daté du lundi 0 h pour reprendre la semaine entière : les
colles de lundi midi, peut-être tenues, retrouvent leur séance. Calendriers
republiés.

## 9 nov. 2026, soir

**Contradiction — l'appel refusé au colleur d'un rattrapage** (Sadik,
capture : « Appel refusé » à la clôture). La feuille d'appel s'ouvre au
colleur par sa cohorte : un groupe G porte sa classe (`cohortes_classes`)
et son colleur l'anime par le colloscope. Le groupe des élèves nommés n'avait
ni l'une ni l'autre : un colleur hors de la classe tombait sur
« introuvable ». Il les reçoit à sa formation — sa classe, son colleur pour
animateur —, et les 89 groupes en place les ont reçus en base.

**Contradiction — le lien de classe de 19 h 07 a fait des groupes de
rattrapage des groupes G** (Sadik, capture du colloscope *Par élève*, 30
nov. : « Rattr. 09/11 18:00 · MP2 · KASKOUS » à la place du groupe, sans
colle). La vue `groupes_de_serie` prend toute cohorte `colle` liée à une
classe : le groupe de l'élève devenait son dernier rattrapage. Ce que le
colloscope en a déduit n'a rien écrit — aucune intégration ni publication
de colloscope entre 19 h 07 et le correctif. Correctif : une nature à part
(lot 3).

**Contradiction — l'élève ne voyait pas son rattrapage dans son emploi du
temps** : l'emploi du temps d'un élève ne montre que les colles de ses
groupes, lus dans `groupes_de_serie` ; le groupe d'un rattrapage n'y était
pas (avant 19 h 07). Il le lit désormais à part.

**Relevé — la base contre la sauvegarde de la nuit du 9 nov.** (restaurée à
part, sans réseau ; empreinte de chaque ligne, table par table) :
- séances : rien hors des classes MP et MPSI, rien avant le 9 nov. ni
  après le 17 ; les MPSI de la semaine identiques à la nuit (hors
  identifiant, réécrit par l'annulation puis le rétablissement) ; les
  séances de cours modifiées l'ont été par des appels et des saisies du
  jour (traces) ;
- reprogrammations : les 53 annulations MP de la semaine, rien d'autre ;
- cohortes : les 89 groupes de rattrapage et 4 groupes de simulation
  (MP*) ; colloscopes : les 3 colloscopes « rattrapage » (MP*, MP1, MP2) ;
- les rattrapages du 16 et du 17 nov. viennent du PDF ;
- dix colles MP de la semaine ne sont pas annulées : lundi midi (commencées
  à l'annulation) et celles dont une planche était prête.

**Contradiction — les colles MP du lundi 9 nov. épargnées par l'annulation**
(Sadik, 9 nov. : « Retire les colles d'aujourd'hui, préprogrammées mais
annulées […] »). L'annulation de 12 h 41 laissait les colles déjà
commencées et celles dont une planche était prête. Les neuf du lundi
(MP* G9, G1, G5 ; MP1 G10, G2, G4, G5 ; MP2 G10, G1) sont annulées et leur
séance retirée — aucune n'avait d'appel, d'absence ni de cahier. Les
planches restent en base, rangées par créneau et semaine. Reste, non
annulée : MP* Physique G10, jeudi 12 nov. 12 h, dont une planche est prête.

## 10 nov. 2026

**Question — par où l'import du 9 nov. a-t-il nommé des élèves** (Sadik :
« la modale Agenda […] ne peut porter le nom d'un élève ») ? Par un script
du socle, qui écrivait la face du rattrapage et publiait par la fonction du
bouton *Publier* ; la route de l'Agenda acceptait `eleves` depuis le lot 1,
la fenêtre ne les saisissait pas. Lot 2 : la fenêtre les cherche parmi les
élèves de la classe, leur groupe en regard ; la route refuse un élève qui
n'y est pas inscrit (`eleve_hors_classe`).

**Chemin écarté — reposer les séances quand on corrige un rattrapage
publié.** Corriger le dépublie, par règle (0.22) : les élèves ont été
prévenus d'un jour et d'une salle, la nouvelle publication les prévient de
nouveau. Nommer un élève après coup, c'est corriger puis publier.

**Question — les colles élève par élève en base** (Sadik : « les groupes ne
deviennent qu'un intermédiaire […] les simulations seraient encore plus
simples »). Une table des élèves attendus d'une séance réunirait les quatre
façons de dire qui passe une colle (groupe et classe, cohorte, cohorte
fabriquée par rattrapage, cohorte par élève des simulations). Réponse
(10 nov.) : **non pour l'instant** — la plateforme est en production, une
migration lourde n'est pas souhaitable ; à reprendre dans une mise à jour
majeure, l'architecture pensée dès le début. Le lot 4 (un rattrapage de
plusieurs classes) attend avec elle : sur le modèle actuel, il serait à
refaire.

## 15 nov. 2026

**Question → réponse (Sadik) — le lot 4, dans le modèle d'aujourd'hui.**
« Je parle surtout de la modale de création de rattrapage, elle doit
fusionner les cartes d'un même créneau. » Le lot 4, remis le 10 nov. à une
refonte, se fait sans elle, sur le modèle des épreuves d'activité (0.20.10) :
un rattrapage porte une ou plusieurs classes ; des groupes G, seulement dans
une classe seule ; des élèves nommés, de ses classes. Publié : un groupe
(ses classes toutes dans `cohortes_classes`), un créneau, une séance par
classe des élèves nommés. Ce qui lisait une séance lit ses sœurs — même
créneau, même heure : `laColle` (élèves, appel fait quand chacune l'est),
les absences de la colle, la fenêtre d'appel (une liste), l'appel écrit
depuis l'évaluation (`ensemble`, chaque séance ses élèves). *Mes colles* et
la tâche des planches n'en gardent qu'une carte. Éprouvé dans une
transaction annulée : MP* + MP1, deux séances d'un créneau, une carte.

**Relevé — les rattrapages du 16 et du 17 retirés par Sadik** (12 h 49 –
12 h 52) : reste d'une migration précédente, fondée sur une requête erronée.

## 16 nov. 2026

**Relevé — les rattrapages de langues du 16 et du 17 reposés.** Sadik les
avait supprimés le 15 avec les colles de la semaine de concentration, les
croyant annulés ; ceux de langues sont maintenus. Reposés d'après le
planning des rattrapages, un par créneau, de plusieurs classes (lot 4) :
culture arabe et traduction, lundi 16, 12 h (MP*, MP2) et 13 h (MP*, MP1,
MP2), M. El Hosainy ; anglais, mardi 17, 12 h et 13 h (MP1, MP2),
Mme Bouchentouf ; quatre élèves chacun. Publiés sans courriel, calendriers
republiés.
