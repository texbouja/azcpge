# 0.02.10 — journal

## 17 nov. 2026

**Question → réponse (Sadik) — que devient l'élève qui part ?** « Ça dépend
des cas : au début d'année ou au milieu/fin. Pour faire simple, un élève
sans bulletin est complètement retiré de la base. Sinon son compte est fermé
mais ses données restent dans la base. Dans les deux cas, l'action doit se
faire volontairement par un membre de la direction avec l'avertissement
adéquat sur les conséquences du geste. » — Date de sortie et motif. Le
courrier suit le premier arbitrage : détruit sans bulletin, fermé avec.

**Contradiction — le statut `ancien` sans geste.** `correction.ts` le tient
pour explicite, l'API sait lister les anciens ; aucun écran ne le pose, et
rien ne retire un élève de ses groupes ni de son compte.

**Relevé — aucun conseil de classe tenu.** Personne n'a de bulletin à ce
jour : toute sortie d'ici la fin du T1 est un effacement. Adam El Yaagoubi
(MP*), parti (Sadik, 17 nov.) : 10 notes, 5 absences, 1 colle notée,
4 groupes, un compte — le geste est à la direction, pas à l'agent.

## 20 nov. 2026

**Contradiction — `superStaff` sans `sysAccountDestroy`.** La sortie d'Adam
El Yaagoubi, par `mouhtaj.hamza@` (`superStaff`), échoue deux fois à 22 h 33 et
22 h 34 : Stalwart répond « You are not authorized to destroy objects of
this type ». Le journal de 0.02 (T4.1) donne au rôle `n`
`sysAccountCreate/Update/Destroy` ; le rôle posé ne portait plus que
`Create/Update` et les deux permissions de mot de passe — aucune trace de ce
qui l'a retiré. Rétabli sur accord de Sadik (CLI, `enabledPermissions/
sysAccountDestroy`) ; `admin` (`i`) la portait. Le refus levé au niveau de la
méthode (`forbidden`) ne passait pas par `CompteNonDetruit` : l'écran disait
« base SIS injoignable », rien n'ayant été écrit pour autant.
