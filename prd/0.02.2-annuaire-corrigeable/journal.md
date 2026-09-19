# 0.02.2 — journal

**Constats d'ouverture (19 sept. 2026)** — relevés sur l'instance et la base
réelles avant d'écrire le plan.

**Les enseignants sont rangés en `candidat`.** Le CHECK de `personnes.statut`
n'admet que `candidat|eleve|ancien` ; les 36 enseignants y sont donc en
`candidat`, et `GET /api/sis/personnes` (leftJoin sur `inscriptions`) les rend
dans la grille avec `classe = —`. Signal métier disponible : ils portent les
69 lignes d'`affectations` (classe + matière), les élèves zéro. Le lot 1 ajoute
`enseignant` au vocabulaire et migre sur ce critère.

**superStaff peut déjà réaménager les groupes.** Éprouvé sous
`bakal.najia` : `x:Account/set` create avec `memberGroupIds`, puis update vers
un autre groupe — permis, appartenance relue conforme. Le rôle `n` porte
Create/Update/Destroy accounts. **Aucune permission à ajouter.**

**Mais créer un `Group` échoue en laissant le rôle implicite** :
`forbidden — You are not authorized to grant permissions: pop3Dele, pop3Retr,
pop3Stat, pop3Uidl, pop3List and 1 more`. Cause : le rôle `Default` appliqué
d'office porte POP3, que le lot 1 de 0.02 a retiré de l'étalon — on ne peut
accorder ce qu'on ne détient pas. **Contournement éprouvé** : passer `roles`
explicitement à la création (`{'@type':'Custom',roleIds:{}}` ou `{g:true}`) →
permis. Le lot 5 doit nommer le rôle.

**Une seule inscription par personne et par année** — `uniqueIndex
inscriptions_personne_annee`. Un changement de classe en cours d'année
**réécrit** la ligne ; la trace est le seul souvenir de l'ancienne. D'où
l'exigence, au lot 2, que la trace nomme ancienne → nouvelle.

**Aucune route d'écriture sur une personne existante.** `app/api/sis/personnes`
expose `GET,POST` ; `[id]/compte` expose `POST`. Pas de `PATCH` : c'est la
dette que ce chantier solde.
