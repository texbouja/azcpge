# 0.61 — Corriger sur la plateforme

Sadik, 17 oct. 2026 :

> sisadmin@ gagne le droit d'écriture sur tout le contenu partagé dans
> Programmes et Témoignages. Il doit bien y avoir quelqu'un qui puisse
> corriger sur la plateforme. On se contente de sisadmin@ pour l'instant.

## 1. Ce qui est, ce qui manque

- **Le droit d'écrire, sisadmin@ l'a déjà.** Les deux tâches du socle
  (`programmes-dans-fichiers`, `temoignages-dans-fichiers`) agissent en son
  nom, et posent les dossiers *Programmes* et *Témoignages* en lui donnant
  tous les droits ; les autres n'y ont que la lecture.
- **Ce qui manque, c'est que sa correction compte.** Les écrans *Programmes*
  et *Témoignages* lisent le dépôt (`data/`), pas *Files* ; et la tâche de
  4 h 15 remet dans *Files* le texte du dépôt dès qu'ils diffèrent. Une
  correction faite sur la plateforme ne s'y voit donc pas, et s'efface la
  nuit.

## 2. La décision (Sadik, 17 oct.)

**La copie de *Files* devient la source.** Le dépôt reste ce qui la
**sème** : un recueil ou un programme nouveau y entre, et la tâche le pose
dans *Files*. Ce qui est dans *Files* ne se remplace plus à l'aveugle.

## 3. La tâche de la nuit : trois textes, pas deux

Chaque fichier posé garde l'**empreinte** du texte du dépôt qui l'a posé
(colonne `empreinte` de `lms_dossiers`). La nuit compare trois choses : le
dépôt, *Files*, et cette empreinte.

| *Files* | Le dépôt | La tâche |
|---|---|---|
| absent | — | le pose ; l'empreinte du dépôt |
| = le dépôt | — | rien (l'empreinte s'aligne) |
| = l'empreinte (personne n'y a touché) | a changé | le remplace ; l'empreinte du dépôt |
| corrigé sur la plateforme | n'a pas changé | **le garde** |
| corrigé sur la plateforme | a changé | **le garde**, et le journal le dit (`! conflit`) |

Un fichier posé avant ce chantier n'a pas d'empreinte : personne n'a pu le
corriger (l'éditeur l'ouvrait en lecture, la nuit remettait le dépôt) ;
identique au dépôt, il la reçoit ; différent, c'est le dépôt qui a avancé,
et il est remplacé.

## 4. Les écrans lisent *Files*

- **Le serveur lit la copie** au nom du compte des tâches (le même jeton
  qu'elles), pas au nom du lecteur : la scolarité, qui annonce au mur sans
  être des groupes partagés, doit lire pareil.
- **Une correction se voit dans la minute** : la liste des fichiers se relit
  au plus toutes les 60 s ; un texte ne se télécharge qu'une fois par
  version (`blobId`).
- **Sans *Files*** (Stalwart muet, fichier pas encore posé), l'écran lit le
  dépôt : il ne reste jamais vide.
- **La fiche se relit du texte** : corriger l'en-tête (un chapitre, une
  épreuve) corrige la carte et ses filtres.

## 5. Corriger : depuis l'écran

La carte d'une planche porte le menu ☰ des programmes — *Voir dans
l'éditeur* —, qui ouvre le fichier de *Files* dans l'éditeur Markdown : en
lecture pour tous, en écriture pour qui en a le droit (sisadmin@).

## 6. Ce qu'on ne fait pas

- **D'autres correcteurs** : sisadmin@ seul, pour l'instant (Sadik). Donner
  la main à un autre, ce sera un partage de plus dans la tâche.
- **Le reste du corpus des programmes** — les notions d'un cours, le
  colloscope (`programmesDuCours`) — continue de lire le dépôt : seuls les
  écrans du Mur passent à *Files*.
- **Rapatrier une correction dans le dépôt** : elle vit dans *Files*, et
  sa sauvegarde est celle de Stalwart, chaque nuit.

## 7. Les lots

| Lot | Ce qui se passe |
|---|---|
| 1 — l'empreinte | la colonne (migration 0134, additive, passée avant la bascule) ; la décision des trois textes, pure, et ses essais |
| 2 — la nuit garde | les deux tâches décident par l'empreinte |
| 3 — l'écran lit *Files* | la lecture de la copie, sa mémoire, son repli sur le dépôt ; *Programmes* et *Témoignages* |
| 4 — corriger depuis l'écran | *Voir dans l'éditeur* sur la carte d'une planche |
| 5 — la recette | sisadmin@ corrige une planche et un programme ; l'écran le montre ; la nuit (à blanc) le garde |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« sisadmin@ corrige une planche et un programme ; l'écran le montre ; la nuit le garde ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
