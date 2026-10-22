# 22 oct. 2026 — la direction lit un espace commun dans Fichiers

## Ce qui est tombé

Une publication d'espace commun — un sujet de DS préparé entre professeurs
d'une matière — ne paraît pas pour la direction dans le LMS, comme le veut
la règle. Mais ses fichiers se lisent dans *Fichiers* par les comptes du
groupe `direction@<domaine>` : le dossier de la publication leur est
partagé en lecture.

## La chronologie

- 24 sept. (0.20) : le partage d'une publication visible ouvre ses
  promotions **et** `direction@`, sans distinguer l'espace commun.
- 22 oct., soir : un professeur publie le premier document d'un espace
  commun ; le dossier s'ouvre aussitôt à `direction@`.
- Le même soir : la question « qui peut voir cette publication ? » révèle
  l'écart ; corrigé et reposé dans l'heure (0.20.4).

## Le diagnostic

- La règle de lecture du LMS (`peutLire`, `publieeAuxEleves`) refuse à la
  direction les espaces entre professeurs. La première hypothèse — un
  défaut de l'écran — tombe : le LMS ne montre rien.
- Le partage réel du dossier, lu dans Stalwart (`FileNode/get`,
  `shareWith`), porte le groupe `direction` en lecture. Ses dossiers
  parents ne sont ouverts qu'au groupe de l'espace : le partage vient du
  dossier lui-même.
- `partageDe` ajoute `direction@` à **toute** publication visible : deux
  couches tiennent deux règles, et c'est la plus large qui décide dans
  *Fichiers*.
- Un relevé de tout le compte `lms` (`scripts/lms-relever-les-partages.ts`)
  confirme : une seule publication touchée, parce que c'était la seule
  d'un espace ; aucune pièce ne portait de lecteur.

## La cause

Le partage dans Stalwart et la règle de lecture du LMS étaient écrits
chacun de son côté. Rien ne les obligeait à dire la même chose.

## Ce qu'on a fait

- Une seule fonction dit désormais qui lit avec les élèves
  (`adresseeAuxEleves`, `groupesEnLecture`) ; le partage et la règle de
  lecture s'y rangent tous deux.
- Un espace commun refuse classes, cohortes et courrier aux élèves : la
  fenêtre de publication ne les offre plus, le serveur les refuse.
- Le partage du dossier touché, reposé ; le relevé, recompté : aucun écart.

## Ce qui reste ouvert

- Le relevé se relance après tout changement de la règle de partage : c'est
  lui qui dit si *Fichiers* lit plus que le LMS.
