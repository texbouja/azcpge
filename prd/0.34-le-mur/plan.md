# 0.34 — Le mur

Sadik, 11 oct. 2026 :

> LMS a besoin d'un mur (à la manière d'un réseau social ou de Google
> Classroom). Une section *Annonces* à part dans la barre, avec une entrée
> *Nouvelle annonce* et une entrée *Flux*.
>
> - Toutes les annonces, sans exception, sont visibles par le superStaff.
> - Les annonces de *Mes cours* et des *Activités* restent, mais en plus
>   d'envoyer des courriers, elles ajoutent une entrée au *Flux*, visible des
>   membres de la classe ou de l'activité qui émet l'annonce. Le corps de
>   l'annonce porte un lien vers la nouvelle publication ou activité.
> - *Nouvelle annonce* est ouverte aux professeurs, au staff et au
>   superStaff. Sa modale choisit le public : des élèves, par classe, comme
>   dans la modale d'une activité ; des professeurs, par matière, sur le même
>   modèle.
> - Chaque annonce se commente.
> - *Annonces* devient l'écran d'accueil des élèves.

## 1. L'annonce

Une **annonce** est un message court, daté, signé, adressé à un **public** :
un titre, un texte (Markdown et formules, comme les commentaires de 0.23),
et, s'il y a lieu, **un lien** vers ce qu'elle annonce. Elle se lit sur le
*Flux* et se commente.

Elle naît de trois façons :

| d'où | qui l'écrit | son public | son lien |
| --- | --- | --- | --- |
| **Nouvelle annonce** | un professeur, le staff, le superStaff | ce que la modale a choisi | aucun |
| le bouton **Annonce** d'un cours (*Mes cours*) | le professeur du cours | les élèves des classes cochées | le cours |
| une **publication** rendue visible avec *Prévenir* coché | son auteur | les élèves des classes visées, les membres des activités visées | la publication |

Les courriers partent comme aujourd'hui ; **l'annonce s'y ajoute, elle ne
les remplace pas**. Sans courrier, pas d'entrée au *Flux* : une publication
sans *Prévenir* ne s'annonce pas.

## 2. Qui lit le Flux

- **Le superStaff lit tout**, sans exception.
- **L'auteur** lit les siennes.
- **Un élève** lit ce qui s'adresse à lui : à sa classe de l'année, à une
  activité dont il est membre, ou à lui nommément.
- **Un professeur** lit ce qui s'adresse à lui nommément, et ce qui
  s'adresse à une activité qu'il anime.
- **Le staff** lit ses propres annonces : le public ne compte que des
  élèves et des professeurs.

Un élève qui rejoint une classe en cours d'année lit ce qui a été annoncé à
la classe avant lui : **une classe cochée en entier est retenue comme
classe**, pas comme la liste de ses élèves du jour. Une sélection partielle
est retenue élève par élève.

Le Flux montre l'**année scolaire en cours**, la plus récente en tête, par
pages.

## 3. Nouvelle annonce

La modale, de haut en bas :

- **Élèves** — les classes, en cases à cocher ; dessous, les élèves des
  classes cochées, *Tous* et un filtre : la même forme que la modale d'une
  activité (`formulaire-cohorte`).
- **Professeurs** — les matières, en cases à cocher ; dessous, les
  professeurs des matières cochées, *Tous* et un filtre. Un professeur de
  deux matières paraît sous chacune et n'est compté qu'une fois.
- **Titre**, **texte**.
- *Annuler* · *Publier*.

Il faut au moins un destinataire. Un **courrier** part à chacun, en copie
cachée, avec le lien de l'annonce : c'est le porteur de notification du
socle (0.04.2) — sans lui, aucun téléphone ne sonne.

## 4. Le Flux

Une colonne de cartes. Chaque carte : l'auteur, l'heure (au fuseau du
centre), le public en **donnée** courte (`MPSI 1 · MP 2 · 3 professeurs`),
le titre, le texte rendu, le lien s'il y en a un, et le **fil** de
commentaires, replié, avec son compte.

Rien n'y est expliqué : pas de bandeau, pas de phrase d'état vide autre
qu'un tiret.

## 5. Les commentaires

Le **fil de discussion** de 0.23, avec une nature de plus (`annonce`) :
quiconque lit l'annonce lit et écrit son fil ; un message se corrige tant
que personne n'a répondu, se masque, ne s'efface pas. **L'auteur de
l'annonce modère.** Un avis par fil et par heure au plus, à l'auteur.

Le superStaff, spectateur des publications en 0.23, **écrit** sur le mur :
il y publie lui-même.

## 6. La barre

Une section **Annonces**, en tête de la barre du LMS :

- **Nouvelle annonce** — professeurs, staff, superStaff ; ouvre la modale,
  comme *Nouvelle activité* ;
- **Flux** — tout le monde.

**Le staff entre au LMS** pour cela, et n'y voit que cette section : il
n'a aujourd'hui aucun écran du LMS (0.20, § 5).

## 7. L'accueil des élèves

L'accueil d'un élève sans choix propre devient **Flux** au lieu de
*Publications* ; *Flux* s'ajoute aux écrans qu'on peut choisir dans
*Paramètres › Mise en page*. Un élève qui a déjà choisi son écran le garde.

## 8. Ce qu'on ne fait pas

- Pas de pièce jointe ni d'image dans une annonce : le lien vers une
  publication y pourvoit.
- Pas de réaction (« j'aime »), pas d'épinglage, pas de compte de lectures.
- Pas d'annonce programmée : la publication programmée s'annonce déjà à
  son heure, par *Prévenir*.
- Les courriers d'avant ce chantier ne se reprennent pas dans le Flux.

## 9. Tranché (Sadik, 11 oct.)

1. **Le Flux suit le courrier** : une publication sans *Prévenir* ne
   s'annonce pas.
2. **Une activité formée s'annonce** à ses membres et animateurs, avec son
   lien et un courrier.
3. **Les autres professeurs d'une classe ne lisent pas** ce qui est annoncé
   à ses élèves : le public est celui qu'on a choisi.
4. ***Nouvelle annonce* envoie toujours son courrier.**
5. **Le superStaff commente** toutes les annonces, et ne modère que les
   siennes.
6. **L'auteur retire son annonce** : elle quitte le Flux, son fil avec.

Rien ne reste à trancher : le plan s'exécute.

## 10. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | l'annonce en base | les tables, la lecture selon le public (§ 2), le droit `annoncer` (professeurs, staff, superStaff) ; épreuves |
| 2 | le Flux | la section *Annonces*, l'écran *Flux*, le staff au LMS |
| 3 | Nouvelle annonce | la modale, l'envoi, le courrier |
| 4 | les commentaires | le fil sous chaque carte ; l'avis à l'auteur |
| 5 | les annonces des cours et des activités | le bouton *Annonce* d'un cours, *Prévenir* d'une publication (cours et activité), l'activité formée |
| 6 | l'accueil des élèves | *Flux* par défaut, et au choix |
| 7 | recette | un compte de chaque rôle, téléphone et poste |

La migration (lot 1) ne fait qu'ajouter : elle passe seule, avant la
bascule du code qui s'en sert.
