# 0.15.8 — Les comptes de fonction

Sadik, 17 nov. 2026 : « donner accès au mur (et seulement au mur) à de
nouvelles catégories d'utilisateurs. Par exemple un responsable de la
restauration qui puisse consulter les réservations des élèves. […] un
nouveau rôle générique dans le socle (sans appui stalwart) auxquels on peut
affecter des droits à la carte selon sa fonction. »

Premier compte : **Jouad Mazouz**, responsable de la restauration, à son
adresse personnelle (`jouadmazouz9@gmail.com`). Le compte est posé dans le
socle le 17 nov., **sans rôle ni mot de passe** : il n'ouvre rien tant que
Sadik n'a pas vu ce qu'il voit (« j'aimerai contrôler ce qu'il voit »).

## Ce qu'est un compte de fonction

Une personne qui travaille pour le centre sans en être ni un élève ni un
membre de l'équipe pédagogique : la restauration, l'internat, l'accueil…

- Elle se connecte au socle avec **son adresse à elle** — elle n'a pas de
  boîte au centre, donc ni courrier, ni agenda, ni contacts, ni Fichiers.
- Elle n'entre **qu'au Mur**, et n'y voit que ce que sa fonction lui ouvre.
- Ses droits sont ceux de sa **fonction**, un rôle nommé `fonction-…` :
  la même table de droits que les autres rôles (écran × action), donc une
  fonction nouvelle est une affaire de droits, pas de code.

## La première fonction : `fonction-restauration`

- Voir les formulaires **Restauration** publiés, et leurs résultats
  (participation, comptes par choix, qui a réservé quoi).
- Les exporter en classeur (*Télécharger* — sans boîte, pas de Fichiers).
- Rien d'autre : ni écrire un formulaire, ni les annonces, ni le blog, ni
  le SIS, ni le LMS.

## Lots

1. **Le rôle de fonction et ses droits** — le socle reconnaît les rôles
   `fonction-…` et les garde tels quels (ils ne deviennent pas « élève ») ;
   ils ne se recopient pas dans Stalwart. L'écran `mur_formulaires`, une
   action par catégorie ; `fonction-restauration` y lit `restauration`.
2. **L'entrée réduite** — un compte de fonction se connecte sans session de
   courrier, arrive au Mur, n'y voit que ses formulaires ; le rail ne montre
   que le Mur ; toute autre adresse le ramène au Mur.
3. **Le contrôle par Sadik, puis l'invitation** — *Voir comme* exige
   l'accord de la personne et sa fiche ; un compte de fonction n'a pas de
   fiche. Sadik contrôle donc par un **mot de passe provisoire**, que
   l'invitation efface (elle retire tout mot de passe existant). Ordinateur
   et téléphone. L'invitation ne part que sur son accord.

## Ce qu'on ne fait pas

- Pas d'écran d'administration des fonctions : une fonction nouvelle se
  pose par une migration (ses lignes de droits), un compte par un script.
  À reprendre si les fonctions se multiplient.
- Pas de boîte Stalwart, pas de copie des rôles vers Stalwart.

## Livré (17 nov. 2026)

1. **Le rôle de fonction** : `fonction-…` reconnu par le socle, gardé tel
   quel, jamais recopié dans Stalwart ; migration 0187 (écran
   `mur_formulaires`, `fonction-restauration` lit `restauration`).
2. **L'entrée réduite** : connexion sans courrier, arrivée au Mur, la seule
   section *Formulaires › Restauration* ; un formulaire s'y ouvre sur ses
   résultats et l'export (*Télécharger*). Rail : le Mur seul ; menu du
   compte : son adresse et la déconnexion. Toute autre adresse ramène au
   Mur. Vérifié au navigateur, bureau et téléphone.
3. **Le contrôle** : Jouad Mazouz porte `fonction-restauration` et un mot de
   passe provisoire, remis à Sadik. Reste : son accord, puis l'invitation
   (qui efface ce mot de passe).

### 19 nov. 2026 — l'invitation remise

L'adresse du 17 n'existait pas chez Gmail (journal). Sadik donne la bonne,
`jaouadmazouz9@gmail.com` : l'adresse du compte est corrigée, l'invitation
renvoyée de `sisadmin@` et remise (19 nov., 10 h 22). Le compte n'a pas
encore de mot de passe : M. Mazouz le choisit par le lien, valable sept
jours.

