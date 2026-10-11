# 0.13.3 — Importer depuis Fichiers

Sadik, 11 oct. 2026 :

> Tous les modules d'import, essentiellement xlsx, doivent offrir la
> possibilité d'importer des fichiers depuis Files.

Une suite de 0.13 (l'import) : le chemin d'import ne change pas, seule sa
porte d'entrée s'élargit.

## 1. Aujourd'hui

Chaque import demande un fichier **du poste** : on cherche le classeur dans
le dossier *Téléchargements*, quand il vit déjà dans *Fichiers* — déposé
par un collègue, partagé par la direction, ou tout juste modifié dans
l'éditeur de documents (0.50). Au téléphone, c'est pire : le classeur n'est
pas sur l'appareil.

Les imports de la plateforme :

| écran | ce qu'il importe | format |
| --- | --- | --- |
| *Inscriptions* (candidats, élèves, enseignants, administration) et *Import* de la rentrée | des personnes | classeur, CSV |
| *Groupes* | les groupes de colle, de TP… | classeur, CSV |
| *Colloscope* | le colloscope du trimestre | classeur |
| *Saisie des notes* | les notes d'un devoir | classeur, CSV |
| *Contacts* (du courrier) | des cartes de visite | `.vcf` |
| *Calendrier* (du courrier) | des événements | `.ics` |

## 2. Ce qui change

À côté de **Choisir un fichier**, chaque import offre **Depuis Fichiers** :

- une fenêtre liste **les fichiers que l'import sait lire** — pour un
  colloscope, les classeurs ; pour les notes, les classeurs et les CSV —,
  pris dans *Fichiers* : les siens et ceux qu'on lui partage ;
- **le plus récent en tête**, avec son dossier et sa date ; un champ pour
  chercher par nom ;
- un clic, et l'import continue **exactement comme aujourd'hui** : choix
  des feuilles, cartes, corrections, *Enregistrer*.

Le fichier n'est ni déplacé ni copié : il est lu, comme s'il venait du
poste. On n'y voit que ce que *Fichiers* montre déjà à la personne.

## 3. Ce qu'on ne fait pas

- **Pas d'export vers Fichiers** (enregistrer un bulletin, un relevé dans
  *Fichiers*) : une demande voisine, à part si elle vient.
- **Pas de navigation dossier par dossier** dans la fenêtre : une liste
  triée et une recherche suffisent à retrouver un classeur ; la navigation
  reste dans *Fichiers*.
- **Les dépôts** — pièces d'une publication, planches, cahier de textes,
  scans — ne sont pas des imports : ils ne changent pas ici.

## 4. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la liste | ce que *Files* montre à la personne, filtré par format, le plus récent en tête ; le fichier se lit, sans copie ; ouvert à tout compte de la plateforme ; épreuves |
| 2 | la fenêtre | **Depuis Fichiers**, commun à tous les imports ; recherche ; téléphone |
| 3 | les imports du SIS | *Inscriptions*, *Import*, *Groupes*, *Colloscope*, *Saisie des notes* |
| 4 | les imports du courrier | *Contacts*, *Calendrier* |
| 5 | recette | un classeur de *Fichiers* importé dans chaque écran, au poste et au téléphone |

Le lot 1 sépare des éditeurs du LMS ce qu'ils savent déjà faire — lister
tout ce que *Files* montre, partages compris (0.32.9) — pour que le LMS et
les imports partagent la même lecture.

## 5. Tranché (Sadik, 11 oct.)

1. **Contacts et Calendrier** ont aussi **Depuis Fichiers**.
2. **Une liste**, le plus récent en tête, avec une recherche — pas de
   navigation dossier par dossier.
3. **20 Mo au plus** pour un fichier lu depuis *Fichiers*.

Rien ne reste à trancher : le plan s'exécute.
