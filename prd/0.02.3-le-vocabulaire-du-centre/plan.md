# 0.02.3 — le vocabulaire du centre : plan

0.02.2 s'est achevé sur une question : trois personnes administrent le centre
sans y enseigner, et le vocabulaire n'avait pas de mot pour elles. Sadik
tranche, et va plus loin — ce que l'annuaire montre doit se nommer par ce que
c'est. Ce chantier applique les deux.

## 1. Ce qu'on fait

**L'administration entre dans le vocabulaire.** Najia BAKAL, Achraf IDBARKA et
Hamza MOUHTAJ cessent d'être « candidats ». Ils ont leur grille, comme les
élèves et les enseignants ont la leur.

**Chaque section de l'annuaire se nomme par ce qu'elle contient.** Les quatre
portaient le même titre, « Inscriptions », parce qu'elles partagent le même
écran. Elles diront désormais *Candidats*, *Élèves*, *Enseignants*,
*Administration* — et porteront chacune son icône.

**Un titre officiel, déduit de la fonction.** Le centre enregistre déjà qui
tient quelle fonction ; le titre en découle et ne se saisit pas : `staff` porte
**Administration**, `superStaff` porte **Direction pédagogique**. Une fonction
qui change emporte le titre avec elle, ce qu'une saisie à côté ne ferait pas.

**La scolarité disparaît des fiches qui n'en ont pas.** Classe, rang de
concours, groupe de TP n'ont aucun sens pour qui administre ou enseigne : la
fenêtre cesse de les proposer. Un champ qu'on ne peut pas remplir sensément
finit par être rempli faussement.

## 2. Ce qu'on ne fait pas

- **Inventer une hiérarchie de titres.** Deux titres, pour deux fonctions —
  ceux que Sadik a nommés, et rien de plus.
- **Donner à l'administration des droits nouveaux.** Ses membres portent déjà
  `staff` et `superStaff` dans l'annuaire ; ce chantier nomme, il n'accorde
  rien.
- **Toucher aux affectations.** Le critère de l'enseignant reste le métier :
  enseigne qui porte une affectation.

## 3. Les lots

**Lot 1 — le mot, et les trois personnes.** `administration` rejoint le
vocabulaire des statuts ; les trois y passent. Reconnus par leur fonction
enregistrée, pas par une liste de noms.

**Lot 2 — les sections se nomment et s'illustrent.** Quatre entrées, quatre
titres, quatre icônes. La grille des élèves cesse de montrer tout le monde.

**Lot 3 — le titre, et les champs qui ont un sens.** Le titre officiel paraît
là où la classe paraissait pour un élève ; la scolarité quitte les fenêtres
qui n'en relèvent pas.

**Lot 4 — recette et clôture.** Par rôle sur le socle en ligne, téléphone,
bascule, tag, publication, section d'état.

## 4. Ce qui reste à trancher

**Une icône demandée n'existe pas dans la version posée.** `user-shield` s'y
appelle `shield-user` — même dessin, nom inversé, donc aucune difficulté. Mais
`user-round-arrow-left` n'existe pas dans la bibliothèque d'icônes telle
qu'elle est figée dans ce dépôt ; elle est apparue plus tard. Trois voies :
relever la version de la bibliothèque (elle fournit toutes les icônes de
l'application, donc ce n'est pas un geste anodin), dessiner celle-ci à la main
dans le dépôt, ou prendre la plus proche qui existe. En attendant l'arbitrage,
les candidats portent `user-round-plus`, et la question est posée au journal.

## 5. État à la livraison — 19 sept. 2026

*Ajoutée à la clôture ; le plan ci-dessus n'est pas réécrit (prd/README).*

**Le centre n'a plus de « candidats » par défaut de vocabulaire.** Cent
quatre-vingt-quatorze élèves, trente-trois enseignants, trois membres de
l'administration — et zéro personne rangée sous un mot qui n'est pas le sien.
Les trois portent leur titre, déduit de leur fonction : *Direction
pédagogique* pour Najia BAKAL et Hamza MOUHTAJ, *Administration* pour Achraf
IDBARKA.

**Les quatre sections se nomment et s'illustrent.** Candidats, Élèves,
Enseignants, Administration — et chacune montre ce qu'elle doit : le statut de
cursus et le rang pour un élève, la matière pour un professeur, le titre pour
qui administre. Une colonne unique qui aurait valu pour les trois n'aurait
valu pour aucun.

**Deux corrections de Sadik ont changé le plan en cours de route**, et toutes
deux portaient sur le métier :

1. **Un professeur tient à des classes, et à plusieurs.** J'allais retirer la
   classe de sa fiche ; c'était faux. Le lien existe déjà — classe, matière,
   année — et c'est lui qui permettra à l'emploi du temps de ne citer que la
   matière. La fiche les montre ; les modifier viendra avec l'emploi du temps.
2. **« 3/2 » n'est pas un rang, c'est un statut de cursus.** Il qualifie la
   deuxième année : première, deuxième ou troisième fois qu'on la fait. Le
   rang, lui, est celui du concours d'accès au centre, il appartient à la
   personne, et un candidat en porte un avant même d'être inscrit. Deux
   champs, deux sens, deux durées de vie.

**Et une règle du métier a simplifié le modèle** plutôt que de l'alourdir :
on ne double pas la première année en prépa — on passe, ou l'on s'en va. La
première année n'a donc qu'un statut possible, qui se lit de la classe. Il ne
s'écrit nulle part, et ne peut pas diverger.

**Vérifié en ligne.** MPSI1 rend `1/2`, MP1 rend `3/2`, sans qu'aucune ligne
ne porte l'un ou l'autre en base. Les quatre grilles rendent des cartes à
375 px, sans débordement.
