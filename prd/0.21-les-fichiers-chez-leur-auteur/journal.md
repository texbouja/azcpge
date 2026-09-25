# Journal — 0.21, les fichiers chez leur auteur

## 25 sept. 2026 — l'ouverture

**Contradiction — 0.20 § 8.** Les pièces vivaient dans le compte de
ressource `lms`, choisi le 23 sept. pour la continuité et la lecture de
l'admin. La suppression d'une publication a montré le coût : quel sort pour
des fichiers qui n'appartiennent à personne ? Sadik adopte le modèle
Classroom/Drive.

**Question → réponse.** Les quatre pertes du modèle Drive, levées par Sadik :
1. continuité : un remplaçant a son propre espace ; un compte qui part perd
   la connexion, ses données restent (clause déjà tenue pour les élèves) ;
2. l'admin perd la lecture des contenus ; `superStaff` garde la sienne. Érigé
   en règle générale : FOUNDATIONS, décision 8 ;
3. le partage d'un fichier attaché à plusieurs publications est leur union :
   accepté ;
4. les fichiers d'un espace commun vivent dans le Files du groupe associé.

**Chemin écarté — demander le sort des fichiers à la suppression** (0.20,
commits `bd35e2b3`, `c2b4efa7`, jamais basculés). Réponse à un problème que
le modèle Drive n'a pas : les fichiers sont à l'auteur, la publication n'en
dispose pas.

**Chemin écarté — attacher depuis Files en copiant dans `lms`.** Garde le
compte `lms` et la question de la suppression ; écarté avec lui.

**Question → réponse.** `superStaff` garde son périmètre de 0.20 : ce qui est
publié, par `direction@`. L'admin perd le sien parce qu'il faussait les
règles ; selon Sadik, « voir sans être vu » aurait aussi gêné les
développements à venir.

**Question → réponse.** Le chemin de dépôt : `LMS/<année>/<Matière>/<Catégorie>/`
(`<année>` = `annee` du SIS, `2026-2027`). Le dossier de l'année porte toutes
les pièces des publications de l'année : un fichier attaché depuis Files,
même d'une année précédente, y est copié. La copie réutilise le `blobId`
(`FileNode/set` create), sans nouveau téléversement — à confirmer au lot 1.
