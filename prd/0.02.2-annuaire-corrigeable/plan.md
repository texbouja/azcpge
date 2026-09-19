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

**Lot 2 — corriger.** La fenêtre d'édition et ce qui la sert côté serveur,
réservé à qui a le droit d'écrire sur les inscriptions — superStaff et
l'administration ; le staff reste en lecture. La trace nomme l'ancienne et la
nouvelle classe.

**Lot 3 — ajouter et filtrer.** Le bouton d'ajout, et le filtre. Le filtre se
retient d'un écran à l'autre tant qu'on ne le vide pas.

**Lot 4 — l'écran Enseignants.** Même grille, même fenêtre, même filtre ; le
statut y est posé d'office. La grille des inscriptions cesse de les montrer.

**Lot 5 — synchroniser.** Le bouton explicite, la mise à jour de
l'appartenance de classe dans l'annuaire, et le signalement de divergence sur
la ligne. C'est ici que le code apprend à nommer le rôle d'un groupe (§ 1).

**Lot 6 — recette et clôture.** Vérifications par rôle sur le socle en ligne,
épreuves d'attaque, téléphone, bascule, tag, publication, section d'état.

## 5. Ce qui reste à trancher

1. **La divergence avec l'annuaire, jusqu'où la dire ?** Un simple témoin sur
   la ligne (« à synchroniser »), ou le détail de ce qui diffère ? Je propose
   le témoin : le détail suppose d'interroger l'annuaire à chaque affichage.
2. **Synchroniser en lot ?** Le même bouton pour quarante lignes cochées,
   comme l'invitation le fait déjà. Je propose oui — c'est le geste de la
   rentrée.
3. **L'adresse du centre est-elle modifiable ?** Elle est l'identité de la
   personne et le lien vers son compte. La changer après création d'un compte
   laisse un compte orphelin. Je propose de la **verrouiller dès qu'un compte
   existe**, et de la laisser libre avant.
