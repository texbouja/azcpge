# 0.42.1 — Le socle sert le LMS

**Gelé le 8 nov. 2026 (Sadik) : ne se lance pas dans l'immédiat. À
discuter — rien n'est implémenté.**

**Ce que ce chantier est vraiment** (Sadik, 8 nov. : « le plan prend trop à
la légère la tâche qui est la sienne ») : la **déconstruction d'une partie
de 0.42**, un chantier coûteux, livré le jour même, qui a touché bien plus
qu'il n'était prévu au départ ; et un changement de la manière dont le LMS
tient ses fichiers, **bien plus imbriqué avec Stalwart et Bulwark que ne
l'est le Mur**. Il ne s'engage qu'après un audit comparable à celui de 0.42,
et une estimation de son coût lot par lot.

## 1. Pourquoi il a été ouvert

Sadik, 8 nov., après les lots 5 à 10 de 0.42 : « Tout cela me semble trop
délicat à maintenir (des interventions locales peuvent casser bien des
choses). La faute peut être est qu'on impose des contraintes à Files en
dehors de ce pour quoi il est prévu. »

**Deux endroits décident qui lit un fichier du LMS** : la base du socle, et
les partages de Stalwart. 0.42 les tient d'accord — un calcul unique, une
réparation chaque nuit, un remède aux appartenances, des entrées « tenues »
—, et chaque limite de Stalwart s'y paie d'un contournement : le compte
neuf invisible aux membres d'un groupe, `maxShares` = 42, l'absence de
corbeille. Le 8 nov., pendant la copie, le remède a fait échouer des
sessions un instant, et un relevé a fait répondre Stalwart 429.

## 2. Pourquoi le Mur n'est pas le modèle qu'il paraît

Le Mur est **né** servi par le socle (0.66) : ses fichiers n'ont jamais eu
d'autre lecteur que le compte des tâches, ni d'autre règle que celles du
socle. Le LMS est né sur Stalwart (FOUNDATIONS, 0.20 : « c'est Stalwart qui
dit si l'auteur a le droit d'écrire là »). Relevé du code, 8 nov. :

| | |
| --- | --- |
| écrans qui lisent un fichier **dans le navigateur, avec les droits de qui regarde** | 7 — publication, cahier, carte de rapport de colle, planche en HTML, sujets, témoignages, suivi TIPE |
| routes du LMS et du SIS qui parlent aux fichiers de Stalwart | 10 |
| modules (`lib/lms`, `lib/sis`, tâches, Mur, partages) qui le font | 36 |
| modules qui **écrivent** un partage | 16 |
| colonnes de la base qui désignent un nœud de Stalwart | 11 |

Et ce qu'un relevé de code ne compte pas :

- **Les dépôts s'écrivent avec les droits de qui dépose** : le professeur
  publie dans son dossier, le colleur dépose dans `Colles`, le co-auteur
  écrit par son droit, l'élève dépose son TIPE (audit 0.42, § 1.3).
- **OnlyOffice édite par WOPI** une pièce de publication ; la co-édition
  suit `canWrite`, pris aux droits Stalwart de qui ouvre.
- **Les documents publiés (0.32.5) se lisent vivants** dans le *Contenu* de
  leur auteur ; **la banque** vit dans son `Contenu/Banque`.
- **Témoignages et sujets de concours n'ont que *Files* pour source**
  (audit 0.42, § 2) : sisadmin@ y rédige.
- **Le quota du socle** compte ce que Stalwart tient ; **la conversion** y
  lit et y dépose ; ***Files*** montre le Drive du centre par une liste
  fermée (0.42, lots 2 à 4).
- ***Voir comme*** passe par le relais JMAP du socle, qui refuse les
  fichiers personnels : un LMS servi par le socle doit y garder sa place.

## 3. Ce que 0.42 a posé, et ce que ce chantier en ferait

| 0.42 | ce qu'il a posé | ici |
| --- | --- | --- |
| lots 1 à 4 | *Files* plus rapide ; ne montre que la liste fermée du Drive du centre et les partages de chacun | **garde** |
| lots 5, 6 | le relevé, le calcul unique, la réparation de nuit | **défait** pour le LMS ; garde pour ce qui resterait partagé |
| lot 7 | les mesures de Stalwart | garde (savoir) |
| lot 8 | la corbeille ; les entrées tenues dans la fenêtre de partage | garde la corbeille ; **défait** les entrées tenues |
| lot 9 | *Files* prévient avant de supprimer une publication ; le LMS suit la suppression | **défait** : *Files* n'est plus la source |
| 10.1 | FOUNDATIONS : la publication « vit chez lui, dans *Mes publications* » | **à ré-amender** — la propriété devient une règle, non un emplacement |
| 10.2 | le remède aux appartenances | **défait** |
| 10.3 | la colonne `compte`, les deux formes | devient trois le temps du passage |
| 10.4, 10.5 | chaque publication de cours chez son auteur, copiée et vérifiée | **troisième déplacement** des mêmes fichiers en un mois |

## 4. Ce qu'il risque

- **Déplacer encore les fichiers** de 55 publications (et ce qui sera
  publié d'ici là), avec le même soin qu'en 10.5 : sauvegarde, copie
  vérifiée, base qui suit, original rangé.
- **Ré-amender FOUNDATIONS** le mois même où il l'a été.
- **La co-édition OnlyOffice** : le socle est déjà l'hôte WOPI ; il devrait
  décider `canWrite` par ses règles, et lire et écrire au nom d'un compte de
  service — à concevoir, à éprouver à deux.
- **Les écrans qui lisent dans le navigateur** passent par des routes du
  socle : chaque lecture d'un fichier traverse le socle (débit, cache, PDF
  et liseuse, téléchargement).
- **Ce qui ne se voit pas** : 0.42 a touché plus que prévu ; ce chantier
  le fera aussi, et devra se découper pour qu'aucune étape déployée ne
  casse la précédente.

## 5. Les voies

| | ce qu'elle fait | ce qu'elle coûte |
| --- | --- | --- |
| **C — consolider 0.42** | garder le montage ; le surveiller (relevé, alertes), l'éprouver (remède, groupes), ne plus y ajouter | le moins ; la fragilité reste, connue et bornée |
| **A′ — les publications seules** | le socle sert les fichiers des publications ; colles, cahier, TIPE restent sur leurs partages | une partie du § 3 ; deux modèles côte à côte |
| **A — tout le LMS** | le socle sert tout ce que le LMS publie ou dépose | tout le § 3 et le § 4 |
| **B — Supabase** | A, avec Supabase Storage et Supabase Auth | A, plus la migration de l'identité (0.15 refait) et une pile de plus à tenir ; son OIDC est en bêta (4 déc. 2025) |

La recommandation du premier jet (« A, avec ce qui existe ») était donnée
sans ce coût en face. **Aucune voie n'est recommandée ici avant l'audit.**

## 6. Avant toute décision

1. **Un audit**, sur le modèle de celui de 0.42 : écran par écran, ce qu'il
   lit et écrit, avec quels droits, et ce qui casse si le partage se
   retire ; l'intégrité des 11 colonnes qui désignent un nœud.
2. **Une estimation, lot par lot**, de A′ et de A, à côté de C.
3. **L'Éditeur (0.32.24)**, dont dépend la manière dont un fichier entre
   dans la plateforme (copie autonome) — gelé.
4. **La question de FOUNDATIONS** (0.32.24, question 1).

## 7. Les questions, après l'audit

1. La voie : C, A′, A ou B ?
2. Où vivent les octets (A′, A) : le compte `lms`, lu par le socle seul, ou
   un stockage objet ?
3. Les copies chez les auteurs (0.42, lot 10.5) : leur exemplaire, ou celui
   que le LMS sert ?
4. Éditer depuis *Files* : tranché par 0.32.24 — non, *Ouvrir dans
   l'Éditeur*.
5. Le périmètre : les publications seules (A′), ou aussi colles, cahier,
   TIPE (A) ?

Sources : audit de 0.42 (`prd/0.42-les-partages-de-files/audit.md`) ;
[Supabase — OAuth 2.1 Server](https://supabase.com/docs/guides/auth/oauth-server).
