# 0.16.2 — La démonstration retirée

La démonstration (0.16, 0.16.1) montre la plateforme sur une classe et des
personnes fictives, rangées **dans la même base** que le centre. Elles ne
restent hors des écrans réels que si chaque écran pense à les écarter.

## 1. Pourquoi la retirer (Sadik, 24 oct.)

« Le mécanisme des démos pollue les données réelles. S'il n'y a pas moyen
de complètement l'isoler, on s'en débarrasse. »

**Il n'y a pas moyen.** Trente-cinq fichiers portent le filtre, chacun à
sa main. Deux écrans l'ont oublié en une semaine :

- **l'Agenda** montre à la direction les périodes de la classe DÉMO ; deux
  échéances TIPE de démonstration y ont été prises pour des vraies,
  renommées et données aux MP (24 oct.) ;
- **le TIPE** les montrait aussi, avant le correctif du 23 oct.

Tout écran à venir devra s'en souvenir. Isoler pour de bon voudrait une
seconde plateforme, avec sa base et ses comptes : hors de proportion avec
ce qu'elle sert.

## 2. Ce qu'on retire

- **Les données** : la classe DÉMO, ses élèves et professeurs fictifs, et
  tout ce qui s'y rattache (`scripts/demo-poser.ts --effacer`).
- **Les trois comptes** `demo.eleve@`, `demo.prof@`, `demo.colleur@` :
  leur identité dans le socle, leur boîte dans Stalwart, leurs dossiers
  dans le Drive du centre.
- **Le code** : *Voir comme* la démonstration, le script qui la pose, le
  filtre `demonstration` de chaque écran.

## 3. Ce qui reste

- ***Voir comme* une personne réelle** (0.16) : l'assistance d'un compte
  par la direction ou l'administration, tracée, montrée à la personne.
- Les colonnes `demonstration` en base, vides, jusqu'à une migration de
  retrait séparée, après la bascule du code qui ne les lit plus.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | effacer les données ; relever qu'aucune ligne n'en reste |
| 2 | détruire les trois comptes, par identifiant, et recompter |
| 3 | retirer le code ; bascule |
| 4 | migration : retirer les colonnes `demonstration` |

## 5. Ce qui se perd

Montrer la plateforme sans montrer de vraies personnes. Pour une
présentation, *Voir comme* un compte de recette garni à la main le
remplace.

## 6. État (24 oct.)

**Clos.** Données effacées et relevées, trois comptes détruits (identité,
boîte, dossiers, quota), code retiré et basculé, colonnes retirées
(0142). *Voir comme* reste l'assistance d'une personne réelle.

