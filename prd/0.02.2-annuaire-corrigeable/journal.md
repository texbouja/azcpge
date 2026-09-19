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

**Réaménagement de la grille (19 sept.) — demandé par Sadik avant tout écran.**
Principe unifiant : **l'état passe dans les boutons** (invitation grisée =
invitée ; *Synchroniser* actif = diverge de l'annuaire). Disparaissent de la
grille : `Classe` (titre de la grille), `Statut` (la grille elle-même),
`Invitation` et `Compte` (boutons, détail du compte dans la modale).

**Conséquence de schéma à ne pas manquer** : `inscriptions.classeId` est
NOT NULL et les candidats n'ont aucune ligne d'inscription — donc *devenir
élève = recevoir une inscription*. Le `statut` d'un élève **se déduit** de
l'inscription au lieu de se saisir : sinon on peut produire `candidat` + classe,
ou `eleve` sans classe, et arbitrer après coup lequel ment.

**Navigation tranchée** : thème `Classes` en barre latérale, une entrée par
classe (réveille le thème annoncé dormant en 0.02 § 8) ; `Candidats` et
`Enseignants` dans le thème `annuaire`. **Les entrées deviennent des données**
— `nomenclature.tsx` ne peut plus être une liste statique. **Une classe n'est
pas un écran mais une portée** : `rbac_ecrans` reste indexé sur `inscriptions`,
sans ligne par classe (sinon maintenance à chaque rentrée).

**Téléphone** : cartes sous un seuil, ce qui lève la Question laissée ouverte
à la recette de 0.02 (table de 855 px défilant dans un cadre de 342).

**Chemin écarté (lot 2) — les règles dans la route.** Le verrou d'adresse, la
déduction du statut et le détail de la trace avaient d'abord été écrits dans
`PATCH /api/sis/personnes/[id]`. Éprouvés, ils auraient exigé de simuler la
base pour trois décisions qui n'y touchent pas. Sortis en fonctions pures dans
`lib/sis/correction.ts` — 17 épreuves les tiennent seules, la route se contente
de câbler. Une règle écrite à deux endroits finit par y être écrite de deux
façons.

**Décision (lot 2) — l'annuaire injoignable verrouille l'adresse.** `compte`
vaut `absent`, `present` ou `inconnu` ; `adresseVerrouillee` ne libère que sur
`absent`. Un annuaire qui n'a pas répondu ne vaut pas un annuaire vide : dans
le doute on ne casse pas le lien entre une fiche et son compte. Vaut aussi
quand la requête n'a pas de credentials (`comptes` vide → `inconnu`).

**Contradiction évitée (lot 2) — `eq(a) && eq(b)`.** La première écriture de
`poserValeurs` combinait deux prédicats Drizzle avec le `&&` de JavaScript,
qui rend le second et jette le premier : l'effacement aurait porté sur toutes
les définitions de la personne. Corrigé en `and(...)` avec `inArray` sur les
seules définitions que le geste touche.

**Contradiction (lot 2bis) — la barre latérale s'indexait sur l'écran.**
`sis-sidebar.tsx` posait `key={ecran.id}`, `t('ecran_'+id)` et
`actif = ecran.id === ecranActif`. Neuf classes plus deux groupes partageant
l'écran `inscriptions`, les trois auraient cassé d'un coup : clés React en
double, toutes les entrées nommées « Inscriptions », toutes actives ensemble.
Corrigé en indexant sur `href`, unique par nature ; `EcranSis` gagne `libelle`
(nom littéral d'une classe, qui ne se traduit pas) et `badge` (effectif).

**Décision (lot 2bis) — le témoin de divergence se tait quand l'annuaire se
tait.** `aSynchroniser` vaut vrai si le compte manque, ou si la classe SIS
n'est pas dans les groupes constatés — mais seulement quand `groupesDuCentre`
a répondu (`groupes.size > 0`). Un annuaire injoignable aurait sinon allumé le
témoin sur les 230 lignes à la fois. `constaterComptes` demande désormais
`memberGroupIds` ; `groupesDuCentre` traduit id → nom en une requête.

**Chemin écarté (lot 2bis) — `t(clé, { default })`.** next-intl n'a pas
d'option `default` : une clé absente jette. Les comptes rendus d'invitation
reprennent la famille `invitation_resultat_*` déjà seedée plutôt que
d'inventer `invitation_echec_*`.

**Contradiction (lot 6) — la cause réelle de la plainte d'ouverture.** « L'écran
des inscriptions sous superStaff est en lecture seule » avait **deux** causes,
pas une. L'absence de `PATCH` en était la moitié ; l'autre est que
`GET /api/sis/personnes` calculait `peutEcrire` depuis `verdict.garde.acces` —
l'accès de l'action qui a ouvert la porte (`consulter`), et non de `ecrire`.
Pour `superStaff`, `inscriptions/consulter` vaut `lecture` : l'écran se croyait
en lecture seule alors que les routes acceptaient ses écritures. Invisible pour
`admin`, dont `consulter` vaut `ecriture`. Corrigé par
`peutEcrire(ecrans, 'inscriptions', 'ecrire')`, sous épreuve.

**Contradiction (lot 6) — trois « candidats » ne sont pas des enseignants.**
La reprise par affectations conforme 33 des 36, pas 36 : `bakal.najia`,
`idbarka.achraf` et `mouhtaj.hamza` n'ont aucune affectation — ils
administrent, ils n'enseignent pas. Le vocabulaire n'a pas plus de mot pour eux
qu'il n'en avait pour les professeurs, et ils tombent donc dans la grille des
Candidats comme s'ils attendaient une classe. Laissés en `candidat`,
**Question posée à Sadik** : faut-il un statut pour l'administration ?
