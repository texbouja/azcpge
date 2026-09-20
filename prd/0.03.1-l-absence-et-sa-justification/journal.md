# 0.03.1 — journal

**Constat (ouverture, 20 sept.) — le modèle est déjà là, l'écran ne l'est
pas.** `presences` porte `etat` (`constatee` | `justifiee`), `justifiee_par`,
`justifiee_le`, `motif` depuis la migration 0011. Rien à créer côté données
pour la justification elle-même ; ce qui manque est le délai, la date portée
par le justificatif, et les trois vues.

**Constat — `parametres` anticipait le besoin.** La table porte déjà
`fuseau = Africa/Casablanca`, posée au 0.02 avec son commentaire : « le fuseau
est une propriété du centre, les fonctions d'horloge le prennent en argument ».
Aucun code ne le lit encore. Le délai s'y range à côté.

**Décision — le dépassement du délai se calcule, il ne s'écrit pas.** Une
absence reste `constatee` ; « non justifiée » est le verdict d'un calcul
(`fin de séance + délai < maintenant`). Une bascule en base aurait demandé une
tâche périodique, qui échoue sans témoin. Conséquence assumée : allonger le
délai fait revenir des absences dans la pile.

**Contradiction à venir — le RBAC déplace un droit.** `appel:ecrire` vaut
aujourd'hui pour `admin`, `superStaff`, `tutor` ; le `staff` n'a que
`consulter`. Or la scolarité doit justifier. L'écran est donc renommé
`absences` et ses actions séparées : `appeler` (constater) et `justifier`
(décider du statut), qui ne vont pas aux mêmes rôles.

**Questions posées à Sadik (plan § 8)** : la date de justification est-elle
saisie (date du justificatif) ou constatée (date de la saisie) ? Et un
professeur peut-il faire l'appel d'une séance qu'il ne donne pas, dans une de
ses classes ?
