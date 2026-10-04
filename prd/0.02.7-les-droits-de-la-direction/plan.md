# 0.02.7 — Les droits de `sisadmin` et de la direction

Le quatrième chantier de l'ordre de 0.40 (plan 0.40, § 8). Il reprend les
constats **C1, C1 bis, C1 ter, C3** (les droits) et **D1, D2** (les fausses
manœuvres), et donne aux épreuves de l'audit la forme d'essais rejouables
(**C2**). Dans la suite du socle du SIS et de ses droits (0.02 à 0.02.6).

## 1. Tranché (Sadik, 3 oct.)

1. **C3** — la direction ne voit que ce qui est publié aux élèves : jamais
   les groupes de professeurs.
2. **C1** — `sisadmin` ne voit pas les publications des groupes de
   professeurs.
3. **C1 bis** — `sisadmin` voit et édite tout ce que voit et édite le
   `superStaff`.
4. **C1 ter** — la décision 8 de `FOUNDATIONS.md` (« l'administration
   administre, elle ne lit pas ») ne dit pas le rôle de `sisadmin`, garant
   de l'intégrité : elle est à amender.
5. **L'amendement (4 oct.)** — « FOUNDATIONS ne pouvait pas prévoir
   l'évolution de l'application selon ce qu'impose le besoin métier.
   L'admin doit pouvoir voir pour éventuellement corriger, de son propre
   compte ou d'un compte impersonnalisé. » La décision 8 devient
   *l'administrateur voit pour corriger* (`FOUNDATIONS.md`, amendé ce jour).

## 1 bis. Établi avant ce chantier

- **Les espaces entre professeurs sont fermés à la direction et à
  l'admin** — 0.20 (« Tranché le 23 sept. », troisième passage : le
  `superStaff` voit ce que voient les élèves, les espaces entre professeurs
  lui restent fermés) ; 0.21, § 4 (les espaces communs et ce qui attend son
  heure restent fermés à la direction). L'écart que l'audit relève (C3) est
  un **défaut du code**, non une décision à prendre.
- **La direction voit ce que voient les élèves** (0.20) ; elle **retire**
  une publication (0.21, § 4).

## 2. Ce qui existe (relevé du 4 oct.)

- **Les droits d'une publication** (`lib/lms/acces.ts`) :
  - `peutEcrire` rend vrai à qui tient `lms › administrer` (`sisadmin`),
    pour toute publication — brouillons et espaces entre professeurs
    compris ; `peutLire` en découle ;
  - `peutLire` rend vrai à qui tient `lms › consulter_tout` (la direction)
    pour toute publication publiée, **espaces entre professeurs compris**.
- **Les écrans** (`rbac_ecrans`) : `admin` a déjà tous ceux du `superStaff`,
  souvent en écriture, **sauf quatre** : *Groupes* (`cohortes`), *Colloscope*,
  la grille des colles (`grille_colles`) et *Rapports de colle*
  (`rapports_colles`). Le dernier est un contenu (notes, observations,
  énoncés) : la décision 8 l'interdit aujourd'hui.
- **Les droits nommés d'une publication** (`lib/lms/entree.ts`,
  `lireDroits`) : toute adresse du centre est admise, **une adresse de groupe
  comprise** (`profs@`, `mpsi2026@`… — 55 groupes) ; le Drive la reçoit
  telle quelle et ouvre les pièces à chaque membre, que le LMS, lui, ne
  montre à personne (D1). Le champ est une saisie libre, sans complétion
  ni nom affiché (D2).
- **Les épreuves d'attaque** (`lib/__tests__/sis-attaque.test.ts`) : quatre
  cas pour l'élève ; celles de l'audit ne se rejouent que de main d'homme
  (C2).

## 3. Le modèle

### 3.1 « Publié aux élèves »

Ce que voient les élèves (0.20) : une publication **parue, non retirée, qui
vise au moins une classe ou une cohorte**.

### 3.2 La lecture de la direction (C3)

`peutLire`, pour `consulter_tout` : vrai pour une publication publiée aux
élèves. Le code rejoint la règle de 0.20 et 0.21 (§ 1 bis).

### 3.3 `sisadmin` (C1, C1 bis)

- **Les publications** : `administrer` donne `peutEcrire` — donc lire et
  corriger — sur ce que voit la direction (§ 3.1, § 1 bis). Il garde
  l'administration du LMS (catégories, dossiers, arborescence). Une
  correction se trace à son nom.
- **Les écrans de la direction** : `admin` reçoit les quatre écrans qui lui
  manquent, aux droits du `superStaff` (migration additive), *Rapports de
  colle* compris.

### 3.3 bis *Voir comme* corrige (4 oct.)

Une session *voir comme* sur un compte réel (l'assistance, 0.16) n'est
plus en lecture seule : la garde du SIS et du LMS y admet les écritures que
la personne pourrait faire elle-même, **tracées au nom de l'admin**
(`impersonatedBy`). Restent refusés au serveur, comme avant : le courrier,
les contacts, l'agenda et les fichiers personnels (le relais JMAP).

### 3.4 Les droits nommés (D1, D2)

- **Au serveur** : une adresse nommée doit être celle d'une **personne du
  centre**, inscrite au SIS ; une adresse de groupe se refuse
  (`adresse_de_groupe`), une adresse inconnue aussi (`adresse_inconnue`).
  L'écran le dit sous le champ.
- **À l'écran** : le champ propose les personnes en cours de frappe (nom et
  adresse), et montre le nom sous chaque adresse retenue. Une faute de
  frappe ne vise plus personne en silence.

### 3.5 Les épreuves rejouables (C2)

Les épreuves de l'audit (C) deviennent des essais de routes : l'élève, le
professeur, le colleur hors de leur portée, sur des identifiants d'autrui ;
la direction et `sisadmin` devant un espace entre professeurs et un
brouillon.

## 4. Les lots

1. **La lecture de la direction et de `sisadmin`** (C1, C3) : « publié aux
   élèves », `peutLire` et `peutEcrire` revus, les listes de *Publications*.
2. **Les écrans de `sisadmin`** (C1 bis) : la migration des quatre écrans.
2 bis. ***Voir comme* corrige** : la garde admet l'écriture, tracée au nom
   de l'admin.
3. **Les droits nommés au serveur** (D1).
4. **Le champ des droits** (D2) : la complétion et le nom.
5. **Les épreuves rejouables** (C2).
6. **Recette** — sur poste et téléphone : la direction et `sisadmin` devant
   une publication aux élèves, un espace entre professeurs, un brouillon ;
   un professeur qui nomme un collègue, puis un groupe.

## 5. Ce que le chantier ne fait pas

- **D3** (la note de DS publiée par un geste) : le chantier des notes.
- **D4** (écrire à une liste) : une épreuve sur l'environnement d'essai, à
  venir avec la migration.
- Le courrier, les fichiers et l'agenda d'autrui restent hors de toute
  lecture, `sisadmin` compris.

## 6. À trancher

1. ~~L'amendement de la décision 8~~ — tranché (§ 1, point 5).
2. ~~Retirer ou modifier~~ — tranché : `sisadmin` corrige (§ 3.3).
3. ~~Qui peut-on nommer dans les droits~~ — tranché (Sadik, 4 oct.) :
   **toute personne inscrite au centre**, élèves compris — les classes
   préparatoires sont un cursus post-bac, chacun y est adulte. Une adresse
   de groupe ou une adresse inconnue se refuse.

## 7. La clôture (4 oct.)

Éprouvé en ligne, sur poste et téléphone, avec le professeur de
démonstration : le champ des droits propose les personnes et nomme celle
qu'il vise ; une adresse de groupe se dit inconnue à l'écran et se refuse
au serveur. Éprouvé par les essais : la lecture de la direction et de
`sisadmin` (publié aux élèves, les espaces entre professeurs fermés), la
garde en *voir comme* et sa trace, le refus des routes rôle par rôle.

Se vérifient à l'usage, sans retenir la clôture : `sisadmin` devant ses
quatre nouveaux écrans, la direction devant un espace entre professeurs,
une correction faite en *voir comme* et sa trace.
