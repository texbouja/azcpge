# 0.22.3 — journal

## 5 oct. 2026

**Contradiction** — la demande dit « une séance de colle individuelle » ; le
modèle n'a pas de séance seule au colloscope, mais des créneaux portés par
une ligne, qui porte la rotation. Relevé : chaque classe a une ligne par
groupe de départ, rotation circulaire partout. La colle s'ajoute donc aux
créneaux de la ligne qui commence par le groupe choisi ; une ligne neuve ne
se crée que si aucune ne commence par lui.

**Chemin écarté** — la recette en ligne par un compte jetable de la
scolarité : sa création n'a pas pu se faire dans cette session, et aucun
compte de démonstration ne porte ce rôle (en donner un à un compte réel
serait une élévation, refusée). À la place :

- l'écriture réelle (`ajouterLaColle`) éprouvée sur la classe DÉMO, dans une
  transaction annulée : créneau ajouté en position 2 de la ligne `G1`,
  ligne neuve au rang 5 en `G3 G4 G1 G2`, colloscope dépublié — puis
  relu intact après l'annulation ;
- les deux modales rendues hors ligne avec la feuille de style en ligne, au
  poste (1280) et au téléphone (390) : aucun débordement. Le pied de la
  modale d'import passait sous le pli au téléphone : corrigé (seul le corps
  défile).

**Contradiction** — la classe DÉMO est exclue des écrans du colloscope
(0.16, lot 2) ; tous les colloscopes réels sont publiés. Un ajout éprouvé à
l'écran dépublierait une vraie classe : il n'a pas été fait. Le parcours
cliqué en ligne reste à Sadik.

**Question** — Sadik, après la livraison : la modale d'ajout manque de la
classe ; créer un compte de démonstration pour la scolarité (« quoique tu
aurais pu instrumentaliser un compte superstaff »). Réponse : lots 5 à 7.

**Contradiction** — la classe DÉMO est retirée de tous les écrans du staff
(annuaire, classes, conseils, portée), pas seulement du colloscope. Un
compte `staff` de démonstration voit donc partout ailleurs les données
réelles, avec les droits de la scolarité. Il n'y a pas d'élévation — on n'y
entre que par *Voir comme*, réservé à qui détient déjà davantage —, mais la
démonstration n'est bornée à DÉMO **que sur le colloscope**. Les autres
écrans du staff : à trancher par Sadik.

**Relevé** — `colleursDesMatieres` et le contexte d'import listaient les
enseignants sans regarder `demonstration` : le professeur de démonstration
(mathématiques) était proposé comme colleur des classes réelles. Corrigé
avec les deux mondes.

**Contradiction** — `demo-poser.ts --poser` lancé après la bascule du lot 6 :
la base est reposée (DÉMO, douze élèves, la fiche `demo-scolarite`), mais
la pose des boîtes s'arrête — l'admin de secours n'est pas dans
l'environnement que l'agent lit pour la base, et l'agent ne le cherche pas
au coffre. Ni boîte ni identité pour `demo.scolarite@` : la pose complète
revient à Sadik, qui détient l'accès.

**Question** — Sadik : le compte `staff` de démonstration n'est pas un
problème tant que seuls superStaff et admin y entrent ; mais **blinder
l'accès aux comptes de démonstration** — leur seul point d'entrée, *Voir
comme* depuis un compte autorisé. Réponse : la règle se tient où toute
session naît (`databaseHooks.session.create.before`) — une session au nom
d'une démonstration doit porter `impersonatedBy`, d'un superStaff ou d'un
admin ; aucun moyen d'entrée (`account`) ne s'y attache ; une adresse de
démonstration nommée à une route d'identité se refuse d'emblée ; le SIS ne
l'invite pas. Relevé avant pose : aucune des trois n'avait de mot de passe,
de clé d'accès, ni de session hors *Voir comme*.

**Chemin écarté** — la recette du lot 7 par un mot de passe temporaire posé
sur `demo.scolarite@` : la règle ci-dessus le refuse désormais, et c'est
voulu. La recette du compte se fait par *Voir comme*.

**Question** — Sadik se reprend : une scolarité de démonstration est
inutile dans *Voir comme* ; revenir à un compte fictif de la scolarité que
l'agent emploie pour ses recettes. Il ne sait pas d'où lancer une commande
qui demande l'admin de secours. Réponse : `scripts/poser-une-boite.sh`,
depuis un terminal de la machine, dans `/opt/azcpge` ; il trouve l'admin de
secours lui-même. La fiche `demo-scolarite` laissée par la pose du lot 7 est
effacée par son identifiant (une ligne), recompte : trois fiches `demo.%`.

**Question** — Sadik : *Ajouter une colle* est éprouvé par lui sur des
données réelles (MP* et MP1, 5 oct. au matin : ajout, correction,
intégration, publication) ; il a posé la boîte de `recette.scolarite@`.
Relevé : aucun doublon de colle à l'emploi du temps (chaque classe, autant
de colles distinctes que de colles, toutes rattachées à leur créneau) ; les
« 23 posées » d'une intégration sont un créneau sur ses 23 semaines.

Recette en ligne par `recette.scolarite@` (rôle `staff` posé ; la copie
dans Stalwart, injoignable de la machine hôte, suit la nuit) : *Importer*
et *Ajouter une colle*, poste et téléphone, sans débordement, *Choisir le
fichier* à l'écran ; la classe s'ouvre sur l'onglet montré et, changée pour
MPSI2, porte ses huit groupes et sa rotation. Rien écrit. Puis mot de passe
et sessions détruits par l'identifiant du compte, recomptés à zéro ;
l'identité et son rôle restent pour la prochaine recette.
