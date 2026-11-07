# 0.34.3 — Le menu d'une annonce

Sadik, 13 oct. 2026 :

> - Est-il possible de rendre le contenu éditable, par son auteur original
>   seulement ;
> - de la retirer aussi, par son auteur ou par les superStaff ;
> - l'affichage du public cible est redondant. Seuls les membres concernés
>   par l'annonce la voient de toute façon. Cette information ne reste
>   visible que dans la modale d'édition et peut être changée à l'occasion ;
> - ajouter la possibilité d'épingler une annonce, seuls les superStaff
>   peuvent le faire.
>
> Tout ça peut résider dans un menu sandwich unique en haut à droite.

## 1. Le menu

Un bouton ☰ en haut à droite de la carte, à qui y a au moins une entrée :

| entrée | à qui |
| --- | --- |
| **Modifier** | l'auteur de l'annonce |
| **Épingler** / **Désépingler** | le superStaff (`lms` · `tenir_le_mur`) |
| **Retirer** | l'auteur, le superStaff |

Le superStaff retire toute annonce — il ne retirait que les siennes
(0.34 § 9.6). Il ne modère toujours que les fils de ses annonces.

## 2. Modifier

La modale de *Nouvelle annonce*, remplie : le titre, le texte, et le
public — qu'on ne lit plus que là.

- **Une annonce libre** : titre, texte et public.
- **L'annonce d'un cours** : titre et texte ; son public est les classes
  du cours, il ne s'y choisit pas.
- **L'annonce d'une publication ou d'une activité** ne se modifie pas : son
  titre et son texte sont ceux de la publication ou de l'activité, qui se
  modifient chez elles. Le menu n'offre que *Retirer*.

Une annonce modifiée le dit, en donnée : *modifiée* après l'heure.
**Un courrier ne part qu'aux destinataires ajoutés** : les autres ont déjà
reçu le premier, et une correction ne réveille pas un téléphone.

## 3. La carte

Le public quitte la carte. En sous-titre : l'auteur, l'heure, *modifiée*
s'il y a lieu. Une annonce épinglée porte une punaise près de son titre.

## 4. Épingler

Une annonce épinglée passe **en tête** du mur, avant les autres, la plus
récemment épinglée d'abord ; la recherche et le filtre la gardent à sa
place si elle répond. Le mur garde qui l'a épinglée et quand.

## 5. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la base | migration 0130 : `epinglee_le`, `epinglee_par`, `modifiee_le` ; le droit `tenir_le_mur` du superStaff ; additive, passée avant la bascule |
| 2 | le serveur | modifier (auteur), retirer (auteur, superStaff), épingler (superStaff), l'ordre ; épreuves |
| 3 | l'écran | le menu, la modale de modification, la punaise, le public retiré ; poste et téléphone |

## 6. Recette (13 oct.)

En ligne, compte de recette de la scolarité (staff), deux annonces d'essai
écrites en base (public : la classe DÉMO, aucun courrier) — une d'un
cours, une libre, plus ancienne, épinglée. 390 px et 1280 px :

- l'épinglée en tête, sa punaise ; le public n'est plus sur la carte ;
- le menu ☰ de l'auteur : *Modifier*, *Retirer* — pas *Épingler* ;
- *Modifier* l'annonce du cours : la modale remplie, sans public ; le titre
  corrigé s'enregistre, la carte dit *modifiée* ;
- *Modifier* l'annonce libre : son public (DÉMO) n'est pas proposé,
  *Enregistrer* reste éteint ;
- *Retirer* : l'annonce quitte le mur.

**Non éprouvé en ligne** : *Épingler* par le superStaff — aucun compte de
recette ne l'est ; le droit et l'ordre le sont par les épreuves. Le public
replacé dans la modale l'est aussi (`publicDansLaModale`) : toutes les
classes ont des élèves, une annonce d'essai leur serait montrée.

Annonces d'essai, mot de passe et sessions de la recette retirés.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« Épingler, éprouvé en ligne par le superStaff ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
