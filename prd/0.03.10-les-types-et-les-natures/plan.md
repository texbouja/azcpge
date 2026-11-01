# 0.03.10 — Les types et les natures

Sadik, 1ᵉʳ nov. 2026 :

> « J'aimerais que la Direction puisse agir sur la liste des “Type” de
> séances reconnues dans Emploi du temps et “Nature” dans Agenda du centre.
> Un module dans Paramètres du SIS. On reprend ce qui est déjà présent et on
> ajoute la possibilité d'en définir d'autres. Le type “Atelier” doit aussi
> réintégrer la liste des “Type” par défaut. De préférence les noms des
> “Types” et “Natures” ne sont plus inscrits en dur dans la base. »

## 1. Une table, au lieu de trois listes

Les natures vivent aujourd'hui dans `lib/sis/natures.ts`, dans trois
contraintes `CHECK` (`regles_type_valide`, `seances_type_valide`,
`periodes_type_valide`) et dans les traductions (`type_…`, `periode_…`).
Elles passent dans **`natures_du_temps`** :

| colonne | sens |
| --- | --- |
| `id` | la clé que portent `regles_seance.type`, `seances.type`, `periodes.type` |
| `libelle` | ce que l'écran dit |
| `regle` | proposée comme *Type* dans l'emploi du temps |
| `periode` | proposée comme *Nature* dans l'Agenda |
| `comportement` | d'une période : `pose` (descend en séances), `interrompt` (période spéciale : les règles n'y posent rien), `rien` |
| `intervenant` | d'une règle : un autre professeur peut la tenir |
| `systeme` | le socle en connaît le sens : le libellé se règle, le reste non, et elle ne s'efface pas |
| `rang` | l'ordre des listes |

Les trois `CHECK` deviennent des clés étrangères vers la table : aucun nom
n'est plus écrit dans le schéma. Les clés existantes (`cours`, `tp`,
`vacance`…) restent : ce sont des identifiants, que les séances, les règles,
les périodes et le code des natures du socle désignent ; un type neuf reçoit
une clé tirée au hasard, jamais son nom.

**Les natures du socle** (`systeme`) : `colle`, `simulation`, `tipe`,
`trimestre`, `colloscope`, `conseil`. Leur sens est écrit dans le code (le
colloscope, le TIPE, le découpage de l'année) ; leur libellé se règle.

**L'Atelier** reste une *Nature* de l'Agenda : Sadik y a renoncé comme
*Type* (« ça lui convient mieux »). La direction pourra l'y ajouter.

## 2. Le socle lit la table

- Les routes des règles et des périodes acceptent ce que la table propose.
- Le calcul du temps prend les comportements de la table : quelles
  périodes interrompent les règles, lesquelles posent des séances.
- Les titres des événements poussés aux calendriers prennent le libellé.

## 3. Les écrans lisent les libellés

*Emploi du temps*, *Ma semaine*, *Agenda*, les fenêtres de la règle et de la
période : la liste et les mots viennent de la table.

## 4. Paramètres › Types et natures

À la direction (superStaff) et à sisadmin@ : chaque nature, son libellé,
*Emploi du temps* et *Agenda* ; pour une période, ce qu'elle fait. Ajouter ;
retirer une nature que rien ne porte. Une nature portée qu'on ne veut plus
proposer se décoche : ce qui la porte reste.

## Lots

1. Migration 0164 : la table, ses natures, les clés étrangères.
2. Le socle lit la table (routes, calcul, calendriers) ; la route des
   Paramètres.
3. Les écrans lisent les libellés.
4. Paramètres › Types et natures.
5. L'épreuve, au bureau et au téléphone.
