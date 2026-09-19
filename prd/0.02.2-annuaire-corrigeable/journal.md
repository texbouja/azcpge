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

**Contradiction (19 sept.) — les attributs métier sont à moitié câblés.**
`attributs_definitions` porte trois lignes seedées en 0.02 (`telephone` texte,
`adresse` texte, `moyenne_bac` nombre ; CHECK type ∈ `texte|nombre|date`), et
`GET /api/sis/moi` les rend, `ma-fiche.tsx` les affiche. Mais **aucun chemin
d'écriture** : ni `formulaire-personne.tsx` ni `POST /api/sis/personnes` ne
mentionnent les attributs — `attributs_valeurs` est vide (0 ligne). Le plan de
0.02 déclarait le mécanisme (§ 3) sans jamais lui donner d'entrée.

**Manquent au schéma** : la **portée** (`tous|eleve`), qui n'existe pas —
`attributs_definitions` n'a que `id, nom, libelle, type, cree_le` — et deux
définitions (`date_naissance` type `date`, `profession_parents` type `texte`).
Aucune migration de valeurs à prévoir, la table est vide.

**Aucun de ces champs ne se pousse** : l'objet `Account` de Stalwart ne porte
pas de champ libre (constat 0.02 § 1). Le partage annoncé en 0.02 § 3
s'applique ici tel quel.

**Réponse (19 sept.) — le staff voit tous les champs.** Sadik tranche contre
la proposition de réserver `moyenne_bac` et `profession_parents` à
superStaff : joindre un élève ou un professeur au téléphone est une tâche
quotidienne du staff, et l'usage des champs (pas seulement leur lecture) est
prévu plus tard. Conséquence : **aucun filtrage champ par champ à la lecture**
— le chemin de lecture reste celui du RBAC d'écran, sans exception par
attribut. L'écriture reste `inscriptions:ecrire` (superStaff, admin).

**Réponses (19 sept.) — les quatre derniers arbitrages.** Plus rien d'ouvert :

- divergence annoncée par un **témoin** sur la ligne, pas par un diff (éviter
  un appel à l'annuaire par affichage) ;
- **synchronisation en lot** sur sélection, sur le modèle de l'invitation ;
- **adresse du centre verrouillée dès qu'un compte existe** (sinon fiche
  orpheline) ; libre avant ;
- **`profession_pere` et `profession_mere`**, deux définitions et non une —
  séparer après la première saisie serait impraticable.
