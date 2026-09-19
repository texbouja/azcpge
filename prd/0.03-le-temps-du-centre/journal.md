# 0.03 — journal

**Contradiction (ouverture, 19 sept.) — le schéma de cpgesis promet plus qu'il
n'a porté.** L'inventaire du modèle précédent vit sous forme exécutable
(`scripts/reprendre-cpge.mjs`) et annonce que « le temporel reste au dump ».
Contrôle fait sur le dump lui-même (`/opt/cpge/.build/sauvegardes/`,
`COPY … FROM stdin`) : **16 tables sur 28 sont vides**. Ont des données :
`seances` 3567, `regles_seance` 133, `periodes` 3, `periodes_classes` 27,
`presences` 58, `jetons_calendrier` 1, plus le non-temporel déjà repris.
Vides : devoirs, notes, grilles, coefficients, appréciations, conseils,
décisions, colles, colle_eleves, presences_colle, notifications, préférences,
remises, periodes_matieres, parametres, sessions_revoquees.

Le périmètre se déduit donc de **l'usage**, pas du schéma — et l'usage
coïncide avec les trois fonctions que Sadik nomme.

**Constat — `seances` ne porte pas de matière.** Colonnes : `type`, `annee`,
`classe_id`, `groupe_id`, `tutor_id`, `debut`, `fin`, `salle`. La matière vit
sur `regles_seance`. Conséquence directe pour l'emploi du temps : il cite la
matière de la règle, il ne la répète pas 3 567 fois.

**Constat — les heures sont déjà murales.** `seances.debut/fin` sont des
`timestamp` sans fuseau, et `regles_seance` porte `debut_le date` +
`heure_debut/heure_fin text`. Rien à convertir à la reprise ; le risque est
d'y toucher, pas de les laisser.

**Contradiction — le professeur ne se déduit pas toujours.** L'idée de tirer
le tutor des affectations (classe × matière) tient **67 fois sur 68** :
`MPSI1` + `Physique` porte deux professeurs (TIGHIOUART Aicha,
HIBATOUALLAH Mohamed). Une règle qui marche 67/68 s'installe puis trahit une
fois, en silence. **Question posée à Sadik** (plan § 7) : les deux se
partagent-ils les groupes de TP ? Si oui, `affectations` gagne un groupe et le
trio classe + matière + groupe lève l'ambiguïté.

**Constat — « agenda » chez cpgesis n'est pas un calendrier.** Ce sont les
**périodes de l'année** : ce qui a une durée sans récurrence (trimestre,
vacances, concours blanc, conseil). Deux états — *planifiée* (n'existe que
dans l'écran) et *intégrée* (ses séances sont dans les grilles, les feuilles
d'appel et les téléphones). L'intégration est un bouton distinct de
l'enregistrement, « parce que publier fait sonner deux cents téléphones ».
C'est mot pour mot notre geste explicite (FOUNDATIONS, décision 8) : la
reprise ne change donc pas la logique, elle la retrouve.
