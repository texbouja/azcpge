# 0.02.5 — la chrome commune : plan

Le SIS s'est donné sa propre barre du haut pendant que le courrier avait la
sienne. Deux barres pour le même geste, dans la même application : ce chantier
n'en garde qu'une.

## 1. Ce qu'on fait

**Le SIS passe en tête du rail.** C'est le module qu'on ouvre le plus au
centre ; il était le dernier parce qu'il est arrivé le dernier.

**Le SIS prend la barre du courrier, telle quelle** — le sandwich, le menu
utilisateur, les mêmes gestes. À une différence près : là où le courrier met
un champ de recherche, le SIS met **le nom de l'écran regardé**. Il n'a pas de
recherche globale, et une barre qui promet ce qui n'existe pas est pire qu'une
barre sobre.

**Les Paramètres quittent le rail pour le menu utilisateur.** Sur téléphone le
rail est une rangée de six icônes en bas de l'écran, et la septième ne tient
pas. Les Paramètres sont ce qu'on ouvre le moins souvent et ce qu'on cherche
le plus volontiers : c'est donc eux qui bougent. Le menu utilisateur, lui, est
monté partout — dans le rail au bureau, dans la barre du haut sur téléphone —
donc rien ne devient inatteignable.

## 2. Ce qu'on ne fait pas

- **Toucher au changement de mot de passe.** Le point l'avait supposé perdu ;
  il vit sous « Sécurité du compte », pas sous « Compte ». Vérifié, rien à
  faire.
- **Donner une recherche globale au SIS.** Chaque grille a son filtre ; une
  recherche qui traverse les écrans est un autre sujet.
- **Réécrire la barre du courrier.** Elle est le modèle, elle ne change pas —
  sauf à recevoir les Paramètres comme le SIS.

## 3. Les lots

**Lot 1 — le rail.** Le SIS en tête, les Paramètres dans le menu utilisateur.

**Lot 2 — la barre du SIS.** Le composant du courrier, le nom de l'écran à la
place de la recherche, et l'état du tiroir pris au même endroit que lui — deux
états pour un même tiroir finiraient par diverger.

**Lot 3 — recette et clôture.** Téléphone et bureau, bascule, tag,
publication, section d'état.

## 4. Ce qui reste à trancher

Rien.

## 5. État à la livraison — 19 sept. 2026

*Ajoutée à la clôture ; le plan ci-dessus n'est pas réécrit (prd/README).*

**Une seule barre, un seul tiroir, un seul endroit pour les réglages.** Le SIS
ouvre sur la barre du courrier — sandwich, nom de l'écran, menu utilisateur —
et son tiroir prend son état au même endroit que lui. Le module passe en tête
du rail, et les Paramètres ont quitté le rail des deux côtés pour le menu
utilisateur, qui est monté partout.

**Vérifié sur les deux écrans.** À 375 px : le sandwich est là, le titre est
dans la barre, le rail du bas montre *SIS, Messagerie, Calendrier, Contacts,
Fichiers* — cinq entrées au lieu de six, et plus de Paramètres à l'étroit. À
1280 px : la barre du haut disparaît comme chez le courrier, le rail vertical
ouvre sur le SIS, et aucun lien de réglages n'y traîne.

**Une redite corrigée en recette** : le nom de l'écran s'écrivait deux fois
sur téléphone, dans la barre et dans la grille. Il ne reste dans la grille que
l'effectif, que la barre ne dit pas.

**Le quatrième point de la demande n'a rien coûté** : le changement de mot de
passe n'avait pas disparu, il n'a jamais été sous *Compte*. Il vit sous
*Sécurité du compte*, et il répond. Vérifier avant de corriger a évité de
défaire ce qui marchait.
