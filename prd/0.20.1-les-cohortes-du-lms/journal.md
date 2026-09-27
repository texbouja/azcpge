# 0.20.1 — Journal

## 27 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** Les changements du LMS qu'implique la
cohorte quittent 0.14 : 0.14 pose la notion (SIS), 0.20.1 l'applique au LMS,
qui vient chronologiquement après (0.20). Repris de 0.14 : son lot 5 et la
réserve du partage dans Stalwart (plan § 5).

## 27 sept. 2026 — lot 1, la mesure du partage

Mesuré sur des comptes jetables (un groupe tenant lieu de `lms`, un
professeur `tutor`, 34 élèves), détruits ensuite, annuaire recompté (292).
Doc lue d'abord : RFC 9670 (`shareWith`, `Id[String[Boolean]]`), la page
*Sharing* de Stalwart, `describe Sharing` sur l'instance.

**Relevé — la limite.** `maxShares: 32` par nœud, **auteur compris** : 32
destinataires passent, le 33ᵉ est refusé (« Maximum number of shares per
item exceeded »), à la création comme à l'ajout. Le réglage est modifiable
(`Sharing.maxShares`, mutable ; défaut 10).

**Relevé — le coût d'un mouvement.** Arrivée ou départ = un patch de clé
(`shareWith/<principal>`), 15 à 45 ms ; les autres destinataires restent.
Dix publications se mettent à jour en un seul `FileNode/set`. Un patch sur
une clé absente est accepté. Un élève en lecture ne repartage pas (refusé).

**Contradiction — un départ ne retire pas l'accès aux pièces.** Stalwart
**recopie le partage du parent dans chaque nœud créé sans partage
explicite**, et les droits d'un nœud sont les siens **plus ceux de son
parent immédiat — un niveau, pas davantage**. Retirer un élève du dossier
d'une publication lui laisse les pièces posées pendant qu'il y figurait :
e01 lit et télécharge encore `enonce.txt` (200) à 0, 3 et 15 s. Une pièce
posée avec un partage explicite (l'auteur seul) ne porte pas la copie et
suit le dossier : retirée, rendue avec lui. Un nœud à deux niveaux sous le
dossier n'en hérite plus rien.

**Contradiction avec 0.20 (latent).** `retirerPublication` et la correction
des classes réécrivent le partage du seul dossier. Une pièce ajoutée
(`ajouterPieces`) à une publication **déjà visible** garde ses lecteurs
après un retrait. Relevé en lecture sur `lms` (83 nœuds) : aucune pièce
dans ce cas aujourd'hui — les onze partages propres sont voulus
(`entrees/<groupe>`, « Livret d'été »).

**Question → réponse (Sadik, le même jour).**
- Partage à une cohorte : **élève par élève** — chaque membre est
  destinataire du dossier ; `maxShares` reste à 32, soit ≈ 29 élèves par
  cohorte (auteur et `direction@` compris). Écartés : relever `maxShares`
  (réglage global, calendriers et carnets compris) ; un groupe Stalwart par
  cohorte (plan § 4).
- Le défaut latent de 0.20 se corrige **maintenant**, avant 0.20.1 : une
  pièce ajoutée se pose avec un partage explicite (titulaire, écriture), et
  les lecteurs ne vivent que sur le dossier. Aucune pièce en place n'étant
  touchée, rien à reprendre dans `lms`.

## 27 sept. 2026 — lot 2, Mes cohortes

**Tranché sans question.**
- *Mes cohortes* : les cohortes qu'on a formées **ou qu'on encadre** ; la
  direction (`consulter_tout`) les voit toutes, sous l'entrée « Cohortes ».
- Former est un geste de qui publie. Corriger : le créateur, la direction,
  un encadrant quand la cohorte donne `editer` aux encadrants. Retirer : le
  créateur et la direction seulement.
- Les séries proposées sont celles du professeur, et celles des cohortes
  qu'il encadre ; la correction lit parmi toutes les séries des professeurs
  (celle d'une cohorte qu'on encadre est à son créateur).
- La portée `{ genre: 'cohorte' }` (le fil d'une cohorte) va au lot 3 : sans
  publication adressée à une cohorte, elle n'aurait rien à montrer.
