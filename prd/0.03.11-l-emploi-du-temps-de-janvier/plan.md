# 0.03.11 — L'emploi du temps de janvier

Sadik, 13 déc. 2026 :

> « Les emplois du temps vont changer à partir de la semaine du 21 dec.
> Malheureusement ils ne sont pas encore disponible et la semaine du 14
> decembre utilisera temporairement ceux d'avant. Par contre les plannings
> annuels portent déjà les traces des changement à venir : les DS des
> matières principales seront effectués lundi matin au lieu de samedi
> matin. Samedi matin sera occupé par des séances de cours normales. »

Ses consignes : vider les emplois du temps et l'Agenda des cours, devoirs
et colles à partir du 21 déc. ; mettre à jour la semaine du 14 d'après les
PDF ; vacances et trimestres ne bougent pas ; pour les colles et les
simulations, seuls les créneaux changent — groupes et numérotation des
semaines restent valides.

Sources (`/home/ubuntu/timetable_new`, hors dépôt) : les plannings annuels
`PLANNING_ANNUEL_{MP,MPSI,ECS1,ECS2}_V09122026.pdf` et les emplois du temps
de la semaine `EDT_{MP,MPSI,ECS}_SEMAINE_14122026.pdf`.

Opération propre à az : le code vit dans `scripts/az/edt-janvier.ts`.
Aucun changement de l'application, aucune migration.

## 1. L'état relevé (13 déc.)

À partir du 21 déc. : 2 775 cours, 292 préparations, 204 TP, 152 TIPE
(206 règles), 2 508 colles (colloscopes intégrés des 9 classes), 21 DS
intégrés et 5 planifiés, tous le samedi (le vendredi pour les langues).
Aucune n'a servi : ni appel, ni absence, ni cahier, ni réaménagement ;
aucune reprogrammation de colle ; aucune simulation (la dernière date du
13 nov.). Les 21 DS ont leur entrée de devoir, sans note.

La semaine du 14 diffère du PDF : § 3.

## 2. Arbitrages (Sadik, 13 déc.)

1. Les DS du nouveau planning se posent **planifiés** — dans l'Agenda, hors
   des emplois du temps — et s'intègrent quand les emplois du temps
   arrivent.
2. Les colles de MP2 de la semaine du 14 restent telles que le colloscope
   les pose (le PDF y écrit « Rattrapages colles »).
3. La semaine du 14 s'aligne sur le PDF en entier, sauf l'« Étude », que la
   plateforme n'a jamais portée.

## 3. Les lots

### Lot 1 — rien après le 20 déc.

- **Règles** : `UNTIL` ramené au `20261220` pour toutes celles qui vont
  au-delà (201 sur 206). Les nouvelles règles naîtront de janvier.
- **Colles** : la fin des bornes de chaque niveau ramenée au **19 déc.**
  (MP, ECS1, ECS2 : 9 avril ; MPSI : 26 juin, à rétablir). La rotation se
  compte depuis le début des bornes, qui ne bouge pas : la colonne d'une
  semaine reste la même quand la fin revient. Créneaux, groupes, programmes
  et rattrapages restent.
- **DS** : les 26 périodes `devoir` à partir du 19 déc. sont retirées, leur
  entrée de devoir avec (aucune note). Celui du 19 déc. (DS Maths, samedi)
  n'est plus au planning : il passe au lundi 21.
- Recalcul des 9 classes du 14 déc. au 31 juil., puis les calendriers
  (classe, correctifs, emplois du temps de chacun), comme après un geste
  de l'écran.

Restent : vacances, trimestres, concentrations, concours blancs, échéances
TIPE, colles du trimestre.

### Lot 2 — la semaine du 14 d'après le PDF

Par les gestes de l'application (réaménager une règle pour une période,
poser une règle, poser et intégrer une période, publier un DS) :

| classe | écart | geste |
| --- | --- | --- |
| MP\*, MP1, MP2 | DS d'anglais ven. 14–16 h (remplace CAT, chimie, français) | DS intégré et publié |
| MP\*, MP1, MP2 | Présentation d'une école d'ingénieurs, ven. 16–18 h, Amphi 1/UIASS | *rencontre* intégrée |
| MP1 | chimie jeu. 20–22 h | règle d'un jour |
| MPSI1–4 | DS d'anglais ven. 16–18 h | DS intégré et publié |
| MPSI1, MPSI2 | TP chimie sam. 14–16 h (G1), 16–18 h (G2) | règles d'un jour |
| MPSI3 | préparations : physique mer., maths jeu. (inversées) | réaménagement |
| MPSI4 | préparations maths mer., physique jeu. (absentes) | règles d'un jour |
| ECS1, ECS2 | DS d'arabe ven. 16–18 h | DS intégré et publié |
| ECS1 | lun. : gestion 14–16 h, informatique 16–18 h (inversés) | réaménagement |
| ECS1 | prépa culture générale mer. 20–22 h ; atelier d'écriture jeu. 16–18 h | règle d'un jour ; *atelier* intégré |
| ECS2 | lun. : informatique 14–16 h, gestion 16–18 h (inversés) ; jeu. 16–18 h français-culture générale au lieu d'HGG | réaménagements |

Le DS Maths du samedi 19 part au lot 1.

### Lot 3 — les DS du planning, planifiés

À partir du 21 déc., d'après les quatre plannings : lundi 8–12 h pour les
matières principales (SI 8–10 h, informatique 10–12 h), 16–18 h pour un
DS de semaine (14–16 h et 16–18 h quand deux langues partagent le
vendredi). **Les heures hors du lundi sont provisoires** : elles se
corrigent à l'intégration. Les jours fériés ne se posent pas (comme en
septembre).

Les ECS n'ont jamais eu de DS dans l'Agenda ; leur planning en donne, ils
se posent comme les autres.

### Lot 4 — quand les emplois du temps arrivent (plus tard)

Nouvelles règles à partir du 21 déc. ; créneaux de colle mis à jour dans le
colloscope, puis fin des bornes rétablie ; DS du lot 3 corrigés et
intégrés.

Fait le 20 déc. (`scripts/az/edt-trimestres.ts`), pour MP\*, MP1, MP2 et
MPSI 1 à 4 (aucun emploi du temps des ECS) :

- **une série de règles par trimestre** — T2 du 21 déc. au 20 mars, T3 du
  21 mars au 12 juin —, la même grille, pour qu'un changement d'un
  trimestre ne touche pas l'autre (Sadik, 20 déc.) : 161 règles chacun ;
  dates retirées reprises des règles d'avant ; l'étude ne se pose pas ;
- les DS de la semaine du 21 (maths, CAT) publiés et intégrés ; les
  suivants restent planifiés ;
- la présentation du 25, *rencontre* qui ne remplace rien ;
- les TP de chimie du 26 (MP\*, MPSI 3), règles d'un jour.

Restent : les créneaux de colle du lundi 12–14 h, la fin des bornes des
MP, les ECS.

## 4. Ce qu'on ne fait pas

- Pas de colles ni de simulations à créer : rien n'en existe après le
  13 nov. pour les simulations, et les colles reviennent avec leurs
  créneaux.
- Pas de retouche des concours blancs et concentrations : les plannings
  V09122026 les gardent aux mêmes semaines (le découpage écrits/oraux
  ne se pose pas plus qu'en septembre).

## 5. Vérification

Relevé avant/après par classe ; emplois du temps des semaines du 14 et du
21 à l'écran, au téléphone, pour un élève et un professeur de recette.
