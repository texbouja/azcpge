# 0.02.2 — l'annuaire corrigeable : plan

0.02 a livré un annuaire qu'on remplit et qu'on ne corrige pas. On peut
inscrire une personne, lui créer un compte, l'inviter — mais pas changer sa
classe, réparer une faute dans son nom, ni la retrouver dans une liste de 230
lignes. Ce chantier ferme ce trou, et sort les enseignants d'une grille qui
n'est pas la leur.

**Pourquoi un chantier inséré et non le 0.03.** Le plan de 0.02 promettait
« créer/inscrire une personne, **porter ses attributs**, et pousser dans
l'annuaire » : la création est livrée, la correction non. C'est une dette de
0.02, pas une nouveauté. Le 0.03 est *le métier* — séances, devoirs, notes ;
y glisser ceci retarderait les deux, et la rentrée n'attend pas.

## 1. Ce que le terrain a appris avant d'écrire ce plan

Quatre constats, tous vérifiés sur l'instance et la base réelles. Ils
changent le contenu des lots, d'où leur place ici.

**Les enseignants n'ont pas de mot.** Le vocabulaire des statuts est
`candidat`, `eleve`, `ancien` — rien pour un professeur. Les 36 enseignants
du centre sont donc rangés en « candidat », et c'est exactement pour cela
qu'ils tombent dans la grille des inscriptions : la base ne sait pas dire ce
qu'ils sont. Ils portent pourtant les 69 affectations (classe + matière), et
aucun élève n'en a une. **Le métier connaît la distinction ; le vocabulaire ne
la porte pas.** L'écran « Enseignants » ne peut donc pas être une simple vue
filtrée : il faut d'abord que la base sache.

**superStaff a déjà les droits demandés.** Vérifié en faisant réellement le
geste sous le compte de Najia BAKAL : créer un compte, le poser dans une
classe, **le déplacer vers une autre** — tout passe. Aucune permission à
ajouter. Une seule réserve, et elle est technique : **créer une classe
nouvelle** échoue, parce que Stalwart voudrait lui accorder d'office des
capacités de relève de courrier que le chantier 0.02 a justement retirées, et
qu'on ne peut pas accorder ce qu'on ne détient pas. Le remède ne touche pas
les droits : il suffit que le code **nomme le rôle** à la création du groupe
au lieu de laisser le serveur choisir. Éprouvé : ainsi, ça passe.

**Changer de classe efface l'ancienne.** La base n'autorise qu'une inscription
par personne et par année. Une réorientation en novembre ne s'ajoute donc pas
à l'ancienne, elle la remplace, et **la trace devient le seul souvenir** de la
classe d'avant. C'est ce qui rend l'écriture de la trace importante ici, pas
accessoire.

**La classe vit à deux endroits** — l'inscription dans notre base, et le
groupe dans l'annuaire. C'est ce qui donne raison à la séparation demandée :
*éditer* touche notre base, *synchroniser* porte le changement à l'annuaire.
Rien ne remonte sans ce geste (arbitrage FOUNDATIONS). La conséquence à ne pas
manquer : entre les deux, la ligne est **en désaccord avec l'annuaire**, et
elle doit le dire — sinon personne ne presse le second bouton.

## 1bis. Les champs du métier — amendement du 19 sept.

**Ce qui existe déjà, et ce qui manque.** La base porte depuis 0.02 un
mécanisme d'attributs métier : une liste de champs déclarés (`telephone`,
`adresse`, `moyenne_bac`) et leurs valeurs par personne. **L'écran « Ma
fiche » les affiche déjà.** Mais aucun écran ne les saisit, aucune route ne
les écrit — et la table des valeurs est vide. Le tuyau est posé des deux
côtés sauf un : l'entrée. C'est ce que ce chantier ajoute.

**La règle de partage, redite.** Ce qui concerne le courrier va dans
l'annuaire ; ce qui concerne la scolarité reste chez nous. Aucun des champs
demandés ne concerne l'annuaire — il n'a d'ailleurs pas de place pour eux, son
objet compte ne porte aucun champ libre. **Ils vivent donc tous dans la base
SIS, et rien de tout cela ne se pousse.** C'est le partage prévu en 0.02, ici
appliqué pour la première fois à de vraies données.

**La portée, qui est la nouveauté.** Tous les champs n'ont pas de sens pour
tout le monde. On distingue donc :

| Champ | Pour qui | Forme |
| --- | --- | --- |
| Téléphone | tout le monde | texte |
| Date de naissance | élèves | date |
| Moyenne du bac | élèves | nombre |
| Adresse postale | élèves | texte |
| Profession du père | élèves | texte |
| Profession de la mère | élèves | texte |

La fenêtre d'édition ne montre donc pas les mêmes champs selon qui l'on
modifie : un enseignant a un téléphone, pas une moyenne du bac. La portée est
une propriété **du champ**, déclarée à côté de son libellé — ajouter un champ
plus tard ne demandera pas de toucher au code.

**Qui voit quoi — tranché le 19 sept.** Le staff voit **tous** les champs.
La raison est métier et elle prime : joindre un élève ou un professeur au
téléphone fait partie de ses tâches quotidiennes, et il est prévu qu'il puisse
plus tard s'en servir, pas seulement les lire. Conséquence pratique : la
lecture ne filtre rien champ par champ — un écran qui montre une fiche la
montre entière. **Écrire** reste réservé à superStaff et à l'administration,
comme pour le reste de l'inscription.

## 1ter. La grille reprise — amendement du 19 sept.

Demandé par Sadik avant tout écran : **moins de colonnes, pour faire place aux
entrées vraiment utiles.** Cinq changements, qui tiennent en un principe.

**Le principe : l'état passe dans les boutons.** Une colonne qui ne fait
qu'annoncer un état — invitée ou non, compte présent ou non — occupe une place
permanente pour une information qu'on lit une fois. Le même état porté par le
bouton qui agit dessus se lit aussi bien et ne coûte rien : *Inviter* grisé
veut dire invitée. On applique la règle partout où elle s'applique.

**Les élèves se rangent par classe.** Une grille par classe, au lieu d'une
liste de 230 lignes. Deux colonnes disparaissent d'un coup : la classe, qui
est le titre de la grille, et le statut, qui ne varie plus puisque toute la
grille est faite d'élèves inscrits.

**Le candidat n'est pas une autre espèce.** Il porte le rôle `eleve` comme les
autres, mais il n'est pas définitivement inscrit : il le devient par une
confirmation et une affectation dans une classe. Il a donc sa propre grille,
celle des gens qui attendent.

**Ce que le schéma disait déjà.** Une inscription ne peut pas exister sans
classe, et les candidats n'en ont aucune. **Devenir élève, c'est donc
exactement recevoir une inscription** — la confirmation n'est pas une case à
cocher à côté, c'est le geste d'affecter à une classe. Le statut en découle et
ne se saisit plus à la main pour un élève : sans cela on pourrait fabriquer un
candidat portant une classe, ou un élève sans classe, et il faudrait ensuite
décider lequel des deux a raison.

**Ce que devient chaque colonne d'aujourd'hui :**

| Colonne | Devient |
| --- | --- |
| Classe | le titre de la grille |
| Statut | la grille elle-même (candidats, ou une classe) |
| Invitation | le bouton *Inviter*, grisé une fois l'invitation partie |
| Compte | quitte la grille — son détail va dans la fenêtre d'édition, et l'écart avec l'annuaire se lit sur le bouton *Synchroniser* |
| Nom, Rang | restent |

**Réserve, et comment elle se lève.** Retirer la colonne Compte retire aussi
ce qui signalait qu'une ligne diverge de l'annuaire — le témoin arrêté au
§ 5.1. Il n'est pas perdu : c'est le **bouton *Synchroniser*** qui le porte,
actif quand la ligne diverge, grisé quand elle est alignée. Même règle que
pour l'invitation, et la place gagnée reste gagnée.

**La place gagnée sert à quoi.** Aux champs du métier (§ 1bis) : le téléphone
d'abord, qui est ce que le staff ouvre l'écran pour trouver.

**Par où l'on passe d'une classe à l'autre — tranché le 19 sept.** Un thème
**Classes** dans la barre latérale, une entrée par classe avec son effectif ;
*Candidats* et *Enseignants* sont des entrées voisines, dans l'annuaire. C'est
le thème que 0.02 annonçait dormant : ce chantier le réveille plus tôt que
prévu. Chaque grille a son adresse propre, donc elle se met en favori et se
partage.

**Ce que cela change dans la barre latérale, et le piège à éviter.** Jusqu'ici
les entrées étaient une liste écrite dans le code ; elles deviennent **des
données** — on ajoute une classe au centre, elle apparaît. Le piège serait
d'en conclure qu'une classe est un écran : les droits se donnent par écran, et
il faudrait alors une ligne de droits par classe, à maintenir à chaque
rentrée. **Une classe n'est pas un écran, c'est une portée** : l'écran reste
*inscriptions*, la classe dit seulement ce qu'on y regarde.

**Sur téléphone, des cartes.** Sous un seuil de largeur, la grille devient une
liste de cartes — nom, rang, téléphone appelable, et les actions. C'est la
réserve posée au journal pendant la recette de 0.02, ici levée : plus de
tableau qui défile au doigt.

## 2. Ce qu'on fait

1. **Corriger une inscription.** Une icône d'édition à droite de chaque ligne
   ouvre une fenêtre de configuration : identité (nom, prénom, adresse du
   centre, adresse personnelle), scolarité (classe, rang de concours, groupe
   de TP), statut. La règle des noms — NOM en capitales, Prénom capitalisé —
   s'y applique comme à l'inscription.
2. **Ajouter.** Un bouton d'ajout qui ouvre la même fenêtre, vide.
3. **Filtrer.** De quoi retrouver quelqu'un dans 230 lignes : par classe, par
   statut, par état d'invitation, par présence de compte, et par recherche
   libre sur le nom ou l'adresse.
4. **Un écran « Enseignants »**, à sa place dans la barre latérale, avec les
   mêmes capacités d'édition. Le rôle y est implicite : ajouter quelqu'un
   depuis cet écran, c'est en faire un enseignant, sans le choisir dans une
   liste.
5. **Synchroniser.** Le bouton qui porte les changements à l'annuaire —
   appartenance de classe comprise — et la ligne qui signale, entre-temps,
   qu'elle diverge.
6. **Le mot qui manquait** : `enseignant` entre dans le vocabulaire des
   statuts, et les 36 personnes concernées y passent.
7. **Les champs du métier saisissables** (§ 1bis) : téléphone pour tous ;
   date de naissance, moyenne du bac, adresse postale et profession du père et
   de la mère pour les élèves. Saisis dans la même fenêtre, affichés dans
   « Ma fiche » comme aujourd'hui.

## 3. Ce qu'on ne fait pas, et pourquoi

- **Supprimer une personne, la désinscrire** — non demandé, et cela pose des
  questions d'archive qui n'ont rien à voir avec corriger une classe.
- **Gérer les matières des enseignants** (les affectations) — elles existent
  en base et se reprendront avec l'emploi du temps, en 0.03.
- **Créer une classe depuis l'écran** — rare, et cela demande le compte
  d'administration applicative (voir § 1). Les neuf classes du centre sont
  posées.
- **Un historique des changements de classe** — la trace le porte ; un écran
  d'historique est un autre sujet.

## 4. Les lots

**Lot 1 — le vocabulaire dit ce qu'une personne est.** `enseignant` rejoint
`candidat`, `eleve`, `ancien`. Les 36 enseignants y passent, reconnus à leurs
affectations. Migration séparée du déploiement, sauvegarde d'abord (règle
AGENTS). Sans ce lot, aucun des suivants ne tient.

**Lot 1bis — les champs du métier.** La portée entre dans la déclaration des
champs ; les deux champs manquants sont déclarés, les trois existants reçoivent
la leur. Rien à migrer : aucune valeur n'a encore été saisie.

**Lot 2 — corriger.** La fenêtre d'édition et ce qui la sert côté serveur,
réservé à qui a le droit d'écrire sur les inscriptions — superStaff et
l'administration ; le staff reste en lecture. La trace nomme l'ancienne et la
nouvelle classe. La fenêtre porte aussi les champs du métier, choisis selon la
portée (§ 1bis).

**Lot 2bis — la grille reprise.** Les grilles par classe et celle des
candidats, les deux colonnes supprimées, l'invitation et la synchronisation
passées en boutons porteurs d'état, le téléphone à la place gagnée. La
confirmation d'un candidat devient le geste de l'affecter à une classe.

**Lot 3 — ajouter et filtrer.** Le bouton d'ajout, et le filtre. Le filtre se
retient d'un écran à l'autre tant qu'on ne le vide pas.

**Lot 4 — l'écran Enseignants.** Même grille, même fenêtre, même filtre ; le
statut y est posé d'office. La grille des inscriptions cesse de les montrer.

**Lot 5 — synchroniser.** Le bouton explicite, la mise à jour de
l'appartenance de classe dans l'annuaire, et le signalement de divergence sur
la ligne. C'est ici que le code apprend à nommer le rôle d'un groupe (§ 1).

**Lot 6 — recette et clôture.** Vérifications par rôle sur le socle en ligne,
épreuves d'attaque, téléphone, bascule, tag, publication, section d'état.

## 5. Ce qui a été tranché

Rien ne reste ouvert ; les cinq points l'ont été le 19 sept.

1. **La divergence avec l'annuaire se dit par un témoin** sur la ligne
   (« à synchroniser »), pas par le détail de ce qui diffère — le détail
   obligerait à interroger l'annuaire à chaque affichage.
2. **Synchroniser marche en lot** : le même bouton pour quarante lignes
   cochées, comme l'invitation le fait déjà. C'est le geste de la rentrée.
3. **L'adresse du centre se verrouille dès qu'un compte existe.** Libre
   avant. La changer après laisserait une fiche pointant vers une adresse que
   l'annuaire ne connaît pas — un compte orphelin.
4. **La profession des parents fait deux champs**, père et mère. Plus lourd à
   saisir, mais on pourra trier et compter ; fusionner deux champs plus tard
   est facile, séparer un champ déjà rempli ne l'est pas.
5. **Le staff voit tous les champs** (§ 1bis).

## 6. État à la livraison — 19 sept. 2026

*Ajoutée à la clôture ; le plan ci-dessus n'est pas réécrit (prd/README).*

**Ce qui est livré.** L'annuaire se corrige. Une icône à droite de chaque ligne
ouvre une fenêtre où l'on reprend l'identité, la scolarité et les champs du
centre ; un bouton ajoute ; un filtre retrouve quelqu'un dans deux cent
trente lignes. Les élèves se lisent **par classe**, les candidats et les
enseignants ont chacun leur grille, et la barre latérale porte les neuf
classes avec leur effectif — elles viennent de la base, pas du code.

**Les champs du métier entrent en service.** Téléphone pour tout le monde ;
date de naissance, moyenne du bac, adresse postale, profession du père et de
la mère pour les élèves. Le mécanisme existait depuis 0.02 et « Ma fiche » les
affichait déjà : il leur manquait une porte d'entrée, c'est tout.

**Ce que le chantier a trouvé en chemin, et qui n'était pas prévu.**

1. **La plainte d'origine avait deux causes, pas une.** L'absence de correction
   en était la moitié ; l'autre est que l'écran demandait le mauvais droit — le
   droit de *consulter* au lieu du droit d'*écrire*. Un superStaff voyait donc
   ses boutons masqués alors que le serveur acceptait ses écritures. Le défaut
   était invisible sous le compte d'administration, dont la consultation vaut
   écriture : voilà pourquoi la recette de 0.02 ne l'avait pas vu.
2. **Les enseignants n'avaient pas de mot.** Trente-trois d'entre eux étaient
   rangés en « candidat » faute de vocabulaire. Ils y sont entrés, reconnus non
   par une liste de noms mais par ce qu'ils font : enseigne qui porte une
   affectation.
3. **Trois personnes restent mal nommées, et c'est une question ouverte** (§ 7).

**Ce qui n'a rien demandé.** Synchroniser existait déjà sans le savoir : la
poussée nommait le rôle explicitement — ce qui la met hors d'atteinte du refus
rencontré à l'ouverture — et réécrivait l'appartenance de classe. Il manquait
le geste pour la demander, et le témoin pour dire quand elle est due.

**Vérifié en ligne.** Par rôle sur le socle : un superStaff écrit, un staff
lit et se voit rendre 404 — non 403 — sur une écriture. Un aller-retour
complet éprouvé sur une personne jetable, puis détruite : création sans
classe (candidat), inscription en MPSI1 (élève), réorientation en MPSI2, une
valeur fautive refusée en nommant son champ. Les traces disent
`inscrite en MPSI1` puis `classe MPSI1 → MPSI2`, et l'inscription reste unique.
À 375 px, les trois grilles rendent des **cartes** et aucune table : la réserve
posée à la recette de 0.02 est levée.

## 7. La question laissée ouverte

**L'administration n'a pas de mot non plus.** La reprise a conformé 33
enseignants sur les 36 personnes concernées. Les trois autres — Najia BAKAL,
Achraf IDBARKA, Hamza MOUHTAJ — n'ont aucune affectation : elles administrent,
elles n'enseignent pas. Elles restent donc « candidates », et paraissent dans
la grille des Candidats comme si elles attendaient une classe.

C'est le même défaut que celui qu'on vient de corriger, sur trois lignes au
lieu de trente-trois. Le réparer demande un mot de plus dans le vocabulaire —
et c'est un arbitrage, pas une saisie.
