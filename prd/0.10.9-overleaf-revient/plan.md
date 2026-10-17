# 0.10.9 — Overleaf revient sur la machine

Sadik, 17 oct. 2026 : les fichiers d'Overleaf quittent le stockage
d'objets et reviennent sur le disque de la machine, comme ceux de Stalwart
(0.10.8). Le stockage d'objets ne garde plus que les sauvegardes de la
nuit. La sauvegarde d'Overleaf ne copie plus tout son volume chaque nuit :
seulement ce qui a changé.

## 1. Pourquoi

- **Le stockage d'objets est trop lent pour un usage en direct** (incident
  du 14 oct., `docs/incidents/2026-10-14-les-fichiers-tardent.md`) : 30 à
  60 fois le disque, des pointes de plusieurs secondes. Overleaf y lit les
  images et les fichiers d'un projet, et y écrit son historique à mesure
  qu'on rédige.
- **La place n'est plus une raison** : le disque est passé à 400 Go
  (17 oct.), dont 314 libres.
- **Le volume attendu n'est pas celui d'aujourd'hui** (~300 Mo). Les
  professeurs, et les élèves qui le demandent, peuvent remplir leurs
  projets : **50 à 100 Go** sont plausibles (Sadik). Le plan est
  dimensionné pour cela.

## 2. Ce qui change

| | Avant | Après |
|---|---|---|
| Les fichiers des projets et leur historique | stockage d'objets (cinq espaces) | le volume d'Overleaf, sur la machine |
| Le volume d'Overleaf | 50 Go | **100 Go** (Sadik, 17 oct. : agrandi plus tard au besoin) ; il garde Overleaf de remplir la machine |
| Sa sauvegarde de la nuit | une archive de tout le volume, trois nuits gardées sur la machine | **ses fichiers eux-mêmes**, envoyés au loin par différence ; aucune copie d'Overleaf sur la machine |
| Le stockage d'objets | les fichiers d'Overleaf, les sauvegardes, l'ancien espace de Stalwart | **les sauvegardes seules** |

À 100 Go, l'archive de chaque nuit aurait pris 300 Go sur la machine (trois
nuits) et relu 100 Go chaque nuit. La sauvegarde par différence ne relit
que ce qui a changé ; la garde longue (sept nuits, huit semaines, un an)
reste au loin.

## 3. Les lots

| Lot | Ce qui se passe | Qui |
|---|---|---|
| 1 — le volume agrandi | le volume grandit, Overleaf en marche | Sadik (`root`), commandes préparées |
| 2 — la sauvegarde par différence | Overleaf sauvegardé fichier par fichier, au loin ; l'archive de la nuit le quitte ; l'épreuve du mois le relit aussi. **Avant tout déplacement** : la première nuit après le retour remplirait sinon le disque | l'agent ; éprouvé sur un dépôt jetable |
| 3 — l'essai | les cinq espaces recopiés sur le disque, Overleaf en marche (il ne lit pas le disque tant qu'il est réglé sur les espaces) ; chaque fichier comparé à son original | l'agent |
| 4 — la bascule | hors des heures de cours : Overleaf arrêté, la différence recopiée, la composition remise sur le disque, Overleaf relancé ; chaque projet relu par son historique | l'agent, Sadik prévenu |
| 5 — le ménage | les espaces d'Overleaf et l'ancien espace de Stalwart vidés, après l'épreuve du mois suivante | Sadik confirme avant |

## 4. Ce qu'on ne fait pas

- **Un plafond par personne dans Overleaf** : les quotas du socle ne
  comptent qu'*Files* et le LMS. Le volume de 100 Go est le seul plafond,
  et suffit à protéger la machine. Un sujet à part, si l'usage le demande.
- **Garder une copie d'Overleaf sur la machine** : sa garde est au loin,
  et la sauvegarde de Contabo (dix jours, toute la machine) couvre la
  perte du serveur.

## État — 17 oct. 2026

Les lots 1 à 4 sont faits. Le volume d'Overleaf est à 100 Go (Sadik) ; la
sauvegarde par différence est éprouvée sur un dépôt jetable et joue pour
de vrai dès la nuit du 18 ; les fichiers sont revenus sur la machine,
Overleaf arrêté 49 s, ses 3 projets et 123 fichiers relus avant et après.

Reste le lot 5 : vider les espaces d'Overleaf et l'ancien espace de
Stalwart, après l'épreuve du 1ᵉʳ novembre, sur confirmation de Sadik.
