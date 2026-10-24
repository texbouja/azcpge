# 25 oct. 2026 — lever une absence échoue

## Ce qui est tombé

Sous un compte de la direction, *Lever* une absence (écran *Absences*,
nouveau geste du chantier 0.03.4) affichait « L'inscription n'a pas pu se
faire. Rien n'a été écrit. » L'absence restait en place. Aucune donnée
n'a été touchée.

## La chronologie

- 25 oct. : le geste *Lever* est mis en ligne (0.03.4), éprouvé par un test
  de route et revu au téléphone jusqu'à la fenêtre de confirmation,
  refermée par *Annuler*.
- Le même soir, première levée réelle par la direction : échec.
- Diagnostic dans le journal du conteneur, correction, bascule dans l'heure.

## Le diagnostic

Le journal du socle portait « l'absence ne s'est pas levée » et la requête
refusée : la mise à jour de la ligne de `presences` à `presence = 'present'`.
Les contraintes de la table le disent : `presences_presence_valide`,
`CHECK (presence = 'absent')`. La table ne porte que les absences ; un
présent n'y a pas de ligne.

## La cause

L'agent a écrit le geste d'après le nom des colonnes, sans lire les
contraintes de la table en base. Le test de la route simulait la base, et
une simulation ne connaît pas les contraintes. La recette au téléphone
s'arrêtait à la confirmation, sans écrire : rien ne pouvait le révéler
avant le premier usage réel.

## Ce qu'on a fait

- Lever efface la ligne d'absence (`DELETE`), ce qui est exactement
  « l'élève était présent ».
- Éprouvé sur la ligne réelle, dans une transaction annulée.
- Le test suit le geste réel.

## Ce qui reste ouvert

- Un geste qui écrit dans une table se lit d'abord à ses contraintes en
  base (`pg_constraint`), pas seulement au schéma du code.
- Le message générique `erreur_indisponible` parle d'inscription sur tous
  les écrans du SIS ; il a égaré la lecture de l'erreur.
