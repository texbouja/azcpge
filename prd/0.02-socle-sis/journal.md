# 0.02 — socle-sis : journal

Ajout seul, daté. Question / Contradiction / chemin écarté.

## 2026-09-17

**Contradiction — le nom du dossier porte un suffixe « -bis ».** Le README du
prd dit que le troisième segment remplace le suffixe `bis`. L'ancien plan 0.02
— retiré, parti de l'hypothèse erronée que Stalwart ne savait pas faire de
RBAC — n'a jamais été committé : le numéro 0.02 n'a jamais été publié, rien
ne l'immunise contre sa réutilisation. Proposition : renommer le dossier
`0.02-socle-sis` tout court. Décision à Sadik.

**Chemin écarté — migrer l'annuaire Stalwart vers PostgreSQL.** Rejeté par
Sadik avant l'écriture du plan (marqué « point rejeté » dans le draft) :
l'annuaire reste interne (RocksDB), la base PostgreSQL du SIS reste seule et
séparée.

**Chemin écarté — des attributs personnalisés sur l'objet Account Stalwart.**
Vérifié dans la doc v0.16 (`/docs/ref/object/account`, à jour du 15 sept.
2026) : l'objet ne porte **aucun champ extensible** — `description`, `locale`,
`timeZone` sont les seuls champs libres, `externalId` est Enterprise. Un
éditeur d'attributs ne peut pas vivre sur l'annuaire. Arbitrage qui en
découle (Sadik, ce jour) : les attributs métier vivent dans la **base SIS**
(portés par un écran des inscriptions), seuls les champs natifs qui ont un
sens sont poussés dans l'annuaire par JMAP, et les attributs restés en base
SIS ne servent qu'au SIS. Stalwart reste détenteur des rôles.

**Chemin écarté — la page de doc `https://stalw.art/docs/develop/rbac.html`.**
Citée par le premier jet du draft : elle n'existe pas (404) — hallucination
d'un autre modèle, corrigée par Sadik. La doc RBAC réelle vit sous
`/docs/auth/authorization/*` et `/docs/ref/*` (consultées, à jour du
15 sept. 2026).

**Question (en attente) — constater sur l'instance le vocabulaire réel des
permissions.** La doc parle deux langues : la référence de schéma
(`/docs/ref/permissions`) écrit `emailSend`, `sysAccountCreate` (camelCase) ;
la page d'autorisation écrit `email-send`, `individual-create` (kebab-case).
L'objet `Role` référence le premier vocabulaire, mais seul le serveur tranche.
Commandes prêtes :

```sh
STALWART_URL=http://127.0.0.1:8080 stalwart-cli query Role
STALWART_URL=http://127.0.0.1:8080 stalwart-cli get Role <id-du-rôle-user>
```

Attend les credentials d'`admin@mpstar.ma` (le mot de passe d'administration de Stalwart dans
`azcpge.env`) — ou Sadik exécute et rend la sortie.

**Question (en attente) — la politique des mots de passe des ~244 comptes
hérités muets.** Posée en 0.00, jamais tranchée : ces comptes (annuaire
interne, `credentials: {}`) attendent une consigne — fichier CSV, politique
initiale, ou saisie au fil de l'eau. L'import CSV de la rentrée (lot 5) est
l'occasion naturelle de la recevoir.

**Question (en attente) — le sort d'`admin@mpstar.ma` après la bascule des
rôles.** Le compte porte aujourd'hui le rôle Admin natif. La cible
FOUNDATIONS (« aucun compte d'administration unique ») veut les capacités
d'exploitation portées par un rôle maison sur des comptes ordinaires —
p. ex. celui de Sadik. Une fois le rôle posé et vérifié, `admin@` rend son
rôle : redevient-il une adresse de service du courrier (rapports, postmaster)
en compte ordinaire, ou disparaît-il ? Décision à Sadik.

**Réponse (même session) — renommage.** Sadik acte : le dossier devient
`0.02-socle-sis` (fait, `mv` du 17 sept.).

**Réponse (même session) — le constat du lot 1.** Sadik donne son accord :
l'agent exécute les commandes d'inspection avec le mot de passe d'administration de Stalwart
lu dans `azcpge.env`, jamais affiché, jamais consigné.

**Réponse (même session) — les comptes restent muets.** Voie retenue :
comptes muets + invitation au fil de l'eau (modèle cpge § 13bis) —
l'invitation (mot de passe initial ou TOTP) est le geste du lot 4, rien à
faire au lot 5. Le CSV mpstar des mots de passe reste un secret archivé,
non une source.

**Constat (même session) — le lot 1, tâche T1.1 exécutée.** Avec
le mot de passe d'administration de Stalwart (accord ci-dessus), sur `127.0.0.1:8080` :

- **Vocabulaire : camelCase.** L'enum `Permission` du serveur (via
  `stalwart-cli describe Permission`) énumère `authenticate`,
  `jmapMailboxGet`, `interactAi`, `impersonate`… La référence de schéma dit
  vrai ; la page d'autorisation (kebab-case) est un rendu éditorial. Le CLI
  *affiche* les permissions en libellés anglais — c'est de là que vient la
  matière de `prd/fondations/role-permissions-stalwart.md`, qui est donc
  exacte comme rendu.
- **Rôles présents** : 4 — `e` System Administrator, `d` Tenant
  Administrator, `c` Group, `b` User. Les built-in sont des `Role` ordinaires
  avec ids courts : référencer `b` dans les `roleIds` d'un rôle maison est
  la voie (à confirmer à la pose T1.2).
- **Contenu réel du built-in `User`** (get Role b) : tout le JMAP/IMAP/
  POP3/ManageSieve/DAV attendu, **plus le self-service** (API keys, app
  passwords, archived items, masked emails, public keys, réglages de son
  compte) et **`interactAi`** — la table de la page d'autorisation (qui
  l'excluait) est en retard sur le serveur.
- **Authentication (singleton)** : annuaire interne (`Directory: none`) ;
  politique Argon2id, 8–128, force modérée, sans expiration ; défauts —
  comptes : `User (b)`, groupes : `Group (c)`.
- **Comptes : 245** — 235 `User`, 9 groupes (`Default`), 1 `Admin`
  (`admin@mpstar.ma`). **Les 9 classes existent déjà comme groupes**
  (`mpsi1`…`mpsi4`, `mp1`, `mp2`, `mps`, `ecs1`, `ecs2`) — posés à l'ère
  cpge ; le lot 4 pousse l'appartenance (`memberGroupIds`), il ne recrée
  pas les groupes. 233 comptes portent déjà une `description` au format
  « Prénom NOM » — le format poussé par T4.4 est celui déjà en usage.
- Comptes non-personnes repérés : `recette`, `recette-totp` (recette),
  `diffuseur` (« Diffusion des calendriers », chantier cpge 0.09) — aucune
  adresse de service (`postmaster@`…) n'existe en compte. Le sort du
  `diffuseur` attend le chantier calendriers (0.03).

**Réponse (même session) — l'administration se sépare en deux comptes.**
`admin@mpstar.ma` **reste le compte natif** Stalwart : rôle Admin built-in
conservé, la main machine du serveur de courrier (CLI, WebUI Stalwart).
SIS est le nouveau venu : l'admin **applicatif** est un compte ordinaire
nouveau, **`sisadmin@mpstar.ma`**, porteur du rôle maison `admin` — c'est
lui que la détection Bulwark reconnaît (T3.2), et lui seul après la
bascule. Le compte de Sadik (`boujaida.sadik`) reste `tutor` — son rôle
vient avec la reprise (T5.3), comme tout enseignant.

**Réponse (même session) — `impersonate` au rôle `admin`.** Accordé :
oui, usage tracé — assistance d'incident.

**Réponse (même session) — le `diffuseur` reste.** Il attend le chantier
calendriers (0.03).

**Réponse (même session) — le workflow des calendriers change complètement.**
Le malentendu à lever : le modèle cpge 0.09 (compte `diffuseur@` publieur,
62 calendriers partagés en lecture) **ne se reprend pas**. Ce sont
`staff`/`superStaff` qui poussent les événements vers les calendriers
Stalwart, **depuis les écrans EDT et Agenda de SIS**, intentionnellement
(bouton « Synchroniser »), avec leurs propres droits. Les élèves et les
professeurs **consultent en lecture seule** les données temporelles — dans
SIS (leurs emplois du temps) comme dans Bulwark (les calendriers partagés
et les events poussés dans leurs calendriers personnels). Le retrait
d'écriture se fait **dans les rôles Stalwart**, y compris dans le natif
`User` qui sert d'étalon — le dashboard Stalwart sait ajouter/retirer des
permissions aux rôles natifs. `diffuseur@` n'aura plus le rôle qu'il
avait ; son sort se règle au chantier 0.03.

**Réponse (même session) — révision complète : quatre arbitrages omis du
draft**, validés avec le modèle précédent mais jamais consignés :

1. **Le portage des rôles par Stalwart n'est pas cosmétique.** SIS devient
   un **client JMAP privilégié du contenu Stalwart**, au même titre que
   Bulwark et en suivant ses patterns — c'est ce qui simplifie la logique
   cpgesis : la diffusion des calendriers n'est plus un workflow à part,
   c'est le même canal, les mêmes routes, les credentials de qui agit.
2. **L'emploi du temps est inaltérable aux élèves et professeurs** — ni
   dans leur écran SIS, ni dans leurs calendriers Bulwark personnels. Un
   événement programmé depuis SIS et poussé vers les calendriers Bulwark
   ne peut être révoqué que par ses créateurs : les deux rôles de
   scolarité (`staff`, `superStaff`) et `sisadmin`.
3. **Le dashboard Stalwart est à `admin@` seul**, et uniquement sur
   `mail.mpstar.ma` — rien n'y mène depuis `az.mpstar.ma`.
4. **`sisadmin@` a tous les droits sur l'applicatif**, même ceux déniés à
   `superStaff` — ses permissions Stalwart sont plus étendues que celles
   de tous les autres utilisateurs.

**Constat à la pose (T1.2) — la référenciation du built-in dans les
`roleIds` d'un rôle maison fonctionne.** `Role` posé avec
`roleIds: {"b": true}` se lit « Extends Roles: User (id: b) » ; le snapshot
le sérialise `#role-b`. Les ids courts (`b`, `c`, `d`, `e`) sont la monnaie
de référence des rôles natifs.

**Constat à la pose (T1.2) — la forme sérialisée des `Set` est un objet
`{<id>: true}`, jamais un tableau.** Doc et plan montrent `[]`/vides ;
le serveur veut `{"g": true}`. `update Authentication singleton --field
'defaultUserRoleIds=["g"]'` est rejeté (« invalidPatch ») ; la voie qui
passe est JMAP `x:Authentication/set` avec `{"g": true}`, relecture à
l'appui. Même forme sur `CalendarEvent/set` : `calendarIds` en création
prend `{"b": true}` (`["b"]` → « Invalid patch operation for
calendarIds » — confirmé dans la source `crates/jmap/src/calendar_event/
set.rs`, branche `patch_parent_ids`). Pour `Role.enabledPermissions`, les
rôles maison posés par snapshot (`{"sysRoleGet": true}`) se relisent
identiques.

**Constat important (T1.2) — le built-in `e` (System Administrator) ne
porte PAS la couche utilisateur.** Ses 452 permissions sont toutes de
gestion (`sys*`, `action*`, `task*`, réglages, observabilité) ; zéro
`jmap*` utilisateur, zéro `calendar*`/`dav*`/`imap*` de service. Un compte
admin Stalwart est donc deux rôles cumulés — d'où `defaultAdminRoleIds
= {e, b}`. Le rôle maison `admin` « le plus étendu de tous » doit porter
l'étalon `b` en plus de la couche exploitation, sinon le webmail de
`sisadmin@` est stérile (premier jet dérivé de `e` seul : `Calendar/get` →
forbidden). Forme retenue du rôle `admin` : `roleIds: {"b"}` +
`enabledPermissions` = exploitation (`e` amputé des interdits § 4 :
`unlimited*`, `fetchAnyBlob`, `tenant-*`, `oAuthClient*`, `interactAi`,
cluster/coordinateur, entreprise ; `impersonate` conservé, accord du
17 sept.) + **ré-activation du bloc d'écriture temporelle** (les 15
identifiants : `jmapCalendarCreate/Update/Destroy`,
`jmapCalendarEventCreate/Update/Destroy/Copy`,
`davCalMkCol/Delete/Put/PropPatch/Copy/Move/Lock/Acl`). C'est la raison
d'avoir amputé `b` par retrait de liste et jamais par
`disabledPermissions` : `admin` ré-active par `enabledPermissions`.

**Épreuves du temps — exécutées (T1.3).** Négatives : compte jetable
`epreuve-temps@` portant le rôle `eleve` (créé puis détruit) —
`Calendar/get` → permis (consultation), `Calendar/set` create →
`forbidden`, `CalendarEvent/set` create → `forbidden`. Positives :
`sisadmin@` (rôle `admin`) — `Calendar/set` create, `CalendarEvent/set`
create/update/destroy → permis. **`recette@` (eleve) et `recette-totp@`
(tutor) portent désormais leurs rôles** (mis à jour, relus) ; les mêmes
épreuves sur ces comptes attendent leurs credentials, non détenus ici
(générés par Sadik). `defaultUserRoleIds` = `eleve` — tout compte nouveau
naît élève, refus par défaut.

**Contradiction — la fenêtre T1.4 annonce « admin@ seul » mais le rôle
`admin` porte `sysAccountQuery`.** T1.3/T1.4 écrivent qu'avant T3.2
l'onglet admin du webmail reste à `admin@` « et à personne d'autre »,
tandis que § 2/§ 4 donnent `sysAccountQuery` au rôle `admin`. L'ancienne
sonde (`checkStalwartAdmin`, `x:Account/query`) verra donc `sisadmin@`
dès la pose du rôle. Sans gravité — c'est le destinataire légitime de
l'onglet — la bascule T3.2 est la fermeture propre de la fenêtre. Consigné
pour lever l'ambiguïté du plan.

**Chemin écarté (même session) — recopier `/opt/cpge`.** Sadik le pose
fermement : le dépôt abandonné est une impasse due aux choix de son début,
et tout recours fréquent est un risque de contamination. Règle de travail
actée : `/opt/cpge` ne sert que de **matériau lu**, et seulement aux points
que le plan nomme exprès — la mécanique de migration (étape nommée, verrou
d'avis, sauvegarde d'abord), les colonnes d'heure murale, la trace en ajout
seul, la reprise des **données** du dump (T5.2, qui appartiennent au
centre). Rien d'autre n'entre. Chaque élément repris se pèse contre
FOUNDATIONS et le plan, FOUNDATIONS gagnant en cas de conflit, consigné
ici. Conséquence immédiate : le schéma `0001-le-socle-sis` (T2.3) s'écrit
depuis le plan et FOUNDATIONS seuls — le fichier cpge ne sert que de modèle
de forme SQL. `sub` (le courtier), `bareme` recopié, le temporel et les
trois matrices RBAC cpge n'y entrent pas.

**Contradiction (T3.1) — `x:Account/get` (soi) est refusé à un `eleve`.** Le
plan fait résoudre les rôles par `x:Account/get` (soi) → `roles` → `Role/get`.
Constaté sur l'instance v0.16.19, avec un compte jetable portant `eleve` (créé
puis détruit, secret jamais consigné) :

- `x:Account/get` (même avec `ids: ["self"]`) → **`forbidden`** — le rôle
  `eleve` ne porte que `sysRoleGet`, pas `sysAccountGet` ;
- `x:Role/get g` → **permis** (le `sysRoleGet` du plan suffit, et rend bien
  `description`, `roleIds`, `enabledPermissions`) ;
- `x:Account/query` → `forbidden` ; `x:Role/query` → `forbidden` ;
- `Principal/get` (`urn:ietf:params:jmap:principals`) → permis, mais ne rend
  que `id`/`type`/`name`/`description`/`email` — **jamais les rôles** ;
- `x:AccountSettings/get` → `description`/`locale`/`timeZone`, pas les rôles.

Vérifié aussi que `sysAccountGet` **n'est pas limité à soi** : un rôle jetable
le portant lit un **autre** compte (`roles`, `name`, `description`). Donner
`sysAccountGet` aux rôles maison ouvrirait donc la lecture de tout compte par
identifiant — identifiants courts et énumérables (`b`, `g`, `h0`…), contraire
à la moindre autorité. Aucune voie « soi-même » n'existe en v0.16.19. La
résolution des rôles de T3.1 est **bloquée** en attente d'un arbitrage de Sadik
(voir la Question ci-dessous).

**Question (en attente) — comment le socle apprend-il le rôle du compte
courant, sans donner `sysAccountGet` ?** Trois voies se dessinent ; la
recommandation de l'agent est la première.

1. **Dériver le rôle du métier SIS** (recommandé) : `personnes.statut`
   (`candidat|eleve|ancien`) + `inscriptions` + `affectations` (enseignant) +
   une fonction de scolarité/direction à poser en base SIS. Le socle calcule
   ses `ecrans` depuis le métier, Stalwart reste seule autorité des
   **permissions**. Alignement par le nom du rôle, comme FOUNDATIONS déc. 7.
   Réserve : les comptes non-personnes (`sisadmin@`, `recette@`) n'ont pas de
   ligne « personne » — il faut une règle pour eux.
2. **Accorder `sysAccountGet` aux rôles maison** : le plan fonctionne tel
   quel, mais tout porteur de rôle lit tout compte (annuaire exposé).
3. **Copier le rôle poussé en base SIS** (à la poussée T4.4 et à la reprise
   T5.3) : le socle lit ce qu'il a poussé ; c'est un duplicata de l'annuaire,
   que le § 3 interdit (« la base SIS ne porte jamais un duplicata »).

**Vérification (à la demande de Sadik) — l'impasse est réelle, mais plus
étroite et moins coûteuse à lever qu'évalué d'abord.** Reprise exhaustive des
sondes, y compris celles jamais faites :

- L'objet `Role` **n'a aucun champ de membres** (`describe Role` :
  description, roleIds, enabled/disabledPermissions, memberTenantId — rien
  d'autre). `sysRoleGet` résout le *nom* et le *contenu* d'un rôle, jamais
  *l'appartenance* : la phrase du plan § 4 (« le socle résout
  l'appartenance ») repose sur un champ qui n'existe pas.
- `x:Role/get` **sans ids** rend toutes les définitions de rôles à un
  `eleve` — toujours sans appartenance. `x:Account/get` **sans ids** →
  interdit.
- La liste **complète** des objets (`describe`, non filtrée) ne contient ni
  « session », ni « whoami », ni « permissions effectives » : aucun objet
  self-service ne porte les rôles (`AccountSettings` → description/locale/
  timeZone ; `AccountPassword` → secret/otp ; `Principal` → id/type/name/
  description/email/capabilities/accounts, jamais les rôles).
- **L'impasse ne concerne que `eleve` et `tutor`**, constat sur les rôles
  posés : `eleve` (g) et `tutor` (h) portent exactement `sysRoleGet` ;
  `admin` (i) porte `sysAccountGet` (442 permissions) — `sisadmin@` se
  résout donc déjà ; `staff`/`superStaff` (lot 4) le porteront aussi par
  conception (§ 4).
- **Nuance de poids** : `Principal/get` par identifiant rend **déjà**
  n'importe quel compte à n'importe quel compte — un `eleve` a lu le
  principal de `sisadmin@` (nom, adresse, description). La « fuite
  d'annuaire » imputée à `sysAccountGet` préexiste donc sous forme
  atténuée ; l'accorder à `eleve`/`tutor` n'ajouterait que rôles, groupes
  (les classes), aliases et quotas — informations scolaires non secrètes
  par nature — et **pas** `sysAccountQuery` : l'énumération par recherche
  resterait fermée, seule la lecture par identifiant s'ouvrirait.

Conclusion de la vérification : le blocage de T3.1 est **confirmé** pour
`eleve`/`tutor` (aucune voie self-service en v0.16.19), mais l'objection de
fuite contre la voie « accorder `sysAccountGet` » est plus faible qu'au
premier jet. La recommandation de l'agent passe de la voie 1 à la voie 2 :
accorder `sysAccountGet` à `eleve` et `tutor` — le plan T3.1 fonctionne
alors tel qu'écrit, pour tous les rôles, sans duplicata ni dérivation.
La voie 1 garde sa réserve rédhibitoire : `recette@` et `recette-totp@`
(porteurs d'`eleve`/`tutor`, non-personnes en base SIS) dériveraient à
`roles: []` et perdraient le rail — la recette T3.4 échouerait. Question
maintenue ouverte.

**Réponse (vérification demandée par Sadik) — l'impasse se lève par la doc
officielle : `GET /api/account`, et sans rien accorder.** Sadik a renvoyé à
la doc officielle de la version posée ; la source publique v0.16.19 (AGPL)
fait foi, croisée avec la doc du site.

- **La source confirme l'impasse telle quelle** : `x:Account/get` exige
  `sysAccountGet` par une table statique (`registry/schema/
  properties_impl.rs`, `fn get_permission()` — `ObjectType::Account →
  SysAccountGet`), sans aucune exception « soi » dans la chaîne
  (`api/request.rs` → `api/auth.rs` → table) ; `Role` n'a pas de champ de
  membres ; le filtre `OBJ_FILTER_ACCOUNT` ne retire qu'une propriété de la
  réponse, il ne borne jamais les objets lisibles.
- **La doc officielle fournit le whoami** : `GET /api/account` — page « API
  Endpoints » et OpenAPI (`api/v1/openapi.yml`) du dépôt : *« Return the
  authenticated account's effective permissions, server edition and
  preferred locale »*, utilisé par la WebUI. Testé sur l'instance avec un
  `eleve` nu : 219 permissions, **`sysRoleGet` présent, `sysAccountGet`
  absent** — et les amputations T1.2 s'y lisent (`pop3Authenticate`,
  `jmapCalendarEventCreate` absents). Authentifié en Basic, accessible à
  tout compte, AGPL, aucune porte enterprise.
- **Résolution de T3.1 retenue** (sans octroi, sans duplicata) :
  1. `sysAccountGet` présent → `x:Account/get` (soi) → `Role/get` → rôles
     exacts — couvre `staff`, `superStaff`, `admin`, `sisadmin@`, porteurs
     par conception (§ 4) ;
  2. sinon `sysRoleGet` présent → palier base, rôle maison : `tutor` si le
     métier SIS le nomme (affectations à l'adresse du compte), sinon
     `eleve` — écrans identiques pour les deux en 0.02, le nom ne sert
     qu'aux traces et à la portée ;
  3. sinon → `roles: []` (user nu, refus par défaut). `recette@` et
     `recette-totp@` passent par la voie 2 : l'étalon `b` ne porte pas
     `sysRoleGet`, le user nu tombe donc en 3, jamais en 2.
  **Règle qui en découle** : tout rôle maison de palier base porte
  `sysRoleGet` (vrai par conception § 4 — à tenir à la pose de
  `staff`/`superStaff`, qui portent `sysAccountGet` et relèvent de la
  voie 1).
- **Chemin écarté — accorder `sysAccountGet` à `eleve`/`tutor`** : plus
  nécessaire, la voie officielle suffit. L'analyse de coût reste ci-dessus
  si un besoin apparaît.
- **AGPL vérifié à la source** : les portes enterprise de v0.16.19 sont les
  objets JMAP `MaskedEmail`/`ArchivedItem`/`Metric`/`Trace`
  (`assert_enterprise_object`, `jmap/src/registry/mod.rs`) et les points
  HTTP `/api/tracing`, `/api/metrics`, logo, export Prometheus, télémétrie,
  quotas par locataire, limite de comptes sous licence, fonctions LLM. Rien
  de ce que le chantier utilise — annuaire interne, comptes,
  credentials/TOTP, rôles et permissions, JMAP de gestion, Basic,
  protocoles utilisateur — n'est derrière une porte ; l'instance se déclare
  `edition: "community"` (le champ existe pour ça). Deux permissions du
  rôle `admin` § 4 (`sysTrace*`, `liveMetrics`) n'ouvrent rien sans
  licence — inertes, comme les `sysMaskedEmail*`/`sysArchivedItem*` que
  l'étalon `b` porte déjà pour le self-service : à laisser telles quelles.
- Note de forme : la doc rend les permissions en kebab-case
  (`jmap-email-get`), l'instance et la source en camelCase
  (`jmapEmailGet`) — le rendu éditorial déjà constaté en T1.1.

**Constat (recette T3.4, en ligne) — le lot 3 tient.** Avec des comptes
jetables (créés puis détruits, secrets jamais consignés), sur le socle
bascule (`az.mpstar.ma`, image du jour) :

- jetable `eleve` → `{roles:["eleve"], ecrans:{fiche:"lecture"}}`, et
  `stalwartAdmin: false` — pas de tableau de bord ;
- jetable `tutor` **avec affectation posée en base SIS** →
  `{roles:["tutor"], ecrans:{fiche:"lecture"}}` — la voie du métier
  (`estTuteur`, liaison par l'adresse) vérifiée de bout en bout ;
- jetable `user` nu → `{roles:[], ecrans:{}}` — refus par défaut, rail
  caché ;
- **`admin@mpstar.ma` → `{roles:[]}` et `stalwartAdmin: false`** —
  l'ancienne sonde (`sysAccountQuery`) l'y laissait : la bascule de
  méthode se voit, `admin@` sort du tableau de bord du webmail, comme
  T1.4 l'annonçait. Sa session passe par le palier 1 (il porte
  `sysAccountGet`), lit ses rôles, et n'y trouve que le built-in `Admin` ;
- les pages `/fr/sis` et ses permaliens répondent 200, le rendu serveur
  montre l'état de chargement — le reste est côté client.

**Constat — `admin@` ne peut plus accorder le rôle `admin`.** La garde
credential/permissions de Stalwart (`can_grant_permissions`) refuse de
donner à un compte des permissions que la credential qui agit ne porte
pas — et l'amputation de l'étalon `b` (T1.2) a retiré l'écriture
temporelle à `admin@` (`e` + `b` amputé), que le rôle maison `admin`
ré-active. L'octroi du rôle `admin` exige donc une credential qui porte
déjà tout ce qu'il accorde : `sisadmin@` lui-même (le cumul est permis).
Conséquence pour T4.4/T5.3 : les poussées de rôles se font par des
credentials qui portent ce qu'elles accordent — `staff`/`superStaff`
portent les leurs, c'est cohérent par construction.

**Chemin écarté (T3.4c) — un jetable porteur du rôle `admin` pour la
recette de l'onglet.** Refusé par la garde ci-dessus, au `create` comme à
l'update (retenter ne servirait à rien). La détection reste prouvée par
le test unitaire (`admin-auth-stalwart-access.test.ts`, palier 1 +
rôle `admin`) ; la confirmation vivante attend la première connexion de
`sisadmin@` — credentials de Sadik.

**Constat — un test environnemental, hors lot.**
`lib/__tests__/health-route.test.ts` échoue sur cette VM : le tas V8
rend « very high: 170 % » quand le test attend « high ». Confirmé isolé,
indépendant du lot (route health intacte) — la machine est à l'étroit,
pas le code.

**Réserve — la vérification téléphone (condition de livraison, AGENTS).**
Sans navigateur ici : le squelette suit les patrons responsifs du socle
(rail horizontal en bas sur téléphone, `min-w-0`, débordements maîtrisés)
et l'API est vérifiée ; l'œil sur l'écran reste à poser — Sadik à la
première ouverture, tous les écrans du lot 6 de toute façon (T6.2).






## 2026-09-18

**Contradiction (T3.2) — la sonde d'admin du webmail dépendait de la base
SIS.** Constatée à l'audit, corrigée le jour même. `checkStalwartAdmin`
passait par `sessionSis`, qui résout les rôles chez Stalwart **puis** les
filtre sur `rbac_ecrans` : une base SIS injoignable rendait `ok: false`,
donc « pas admin ». Le conteneur `sis-db` arrêté fermait le tableau de bord
de Bulwark à `sisadmin@`. Or le rôle `admin` est accordé dans l'annuaire, et
l'annuaire seul en est l'autorité — la base SIS porte ce que le module
*montre*, pas qui administre. La sonde appelle désormais
`estAdminApplicatif` (`lib/sis/session.ts`), qui ne parle qu'à Stalwart. Le
repli sur `password` existait, mais il n'était écrit nulle part : un couplage
que personne n'avait décidé valait mieux constaté que découvert un soir de
panne. La doctrine que la correction inscrit dans le code (rappelée par Sadik
depuis le draft) : **`admin@mpstar.ma` administre Stalwart sur
`mail.mpstar.ma` et rien n'y mène depuis `az.mpstar.ma` ; `sisadmin@` est
l'admin applicatif sur le socle — Bulwark, SIS compris.** `admin@` sort par
construction et non par exception : son rôle est le built-in `Admin`, la
résolution ne rend que les `Custom`.

**Contradiction (§ 4 / T4.2) — le RBAC d'écran perdait son action entre la
table et la session.** `rbac_ecrans` est `(rôle × écran × action × accès)` ;
`ecransPourRoles` agrégeait par écran et jetait l'action. Pour `superStaff`,
`inscriptions/consulter=lecture` et `inscriptions/ecrire=ecriture`
s'écrasaient en un seul `ecriture`. Le plan fait pourtant du garde d'écriture
du lot 4 un lecteur de cette table (T4.2) : il n'aurait rien eu à
interroger. Corrigé pendant que le module est un squelette et qu'aucune route
n'écrit — la session rend `écran → action → accès`, et `accesA`/`peutEcrire`
sont la seule lecture que les routes auront le droit de faire. Une ligne
`aucun` n'ouvre rien et ne referme rien de ce qu'un autre rôle du cumul a
ouvert.

**Contradiction — aucune porte ne lançait les 297 fichiers de test.** Pas de
script `test` dans `package.json` ; `bascule.sh` et le pre-commit ne tenaient
que `typecheck` et `lint`. L'épreuve adaptée en T3.2 et celle du schéma (T2.4)
ne défendaient donc plus rien. `npm test` existe, et la bascule le passe avant
de construire (≈ 2 min — le pre-commit ne peut pas les porter à chaque
commit). Ce qui a d'abord empêché d'ouvrir la porte : `health-route` échouait
ici. **Ce n'est pas la mémoire de l'hôte**, contrairement à ce que le constat
du 17 sept. supposait — c'est la fixture, qui fixe 4 Go de tas utilisé et
laisse le dénominateur à V8, lequel dimensionne sa limite d'après la RAM de la
machine : 90 % d'une limite de 4,4 Go ailleurs, 170 % des 2,35 Go d'ici, donc
la mauvaise bande. La fixture se calcule depuis la limite constatée. La suite
passe entière pour la première fois : 298 fichiers, 3846 épreuves.

**Contradiction de conduite — deux agents ont écrit dans le dépôt en même
temps.** Le 17 au soir, une session `opencode` (signant `big-pickle`) et une
session Claude ont travaillé sur `/opt/azcpge` et sur la branche `main`
pendant le même créneau, sans se voir : la seconde a audité un état que la
première corrigeait, et un `git push` de l'une a emporté les commits de
l'autre. Rien n'a été perdu — mais le reflog montre que la première pratique
le `git reset --hard HEAD~1` pour reprendre un commit, ce qui aurait suffi.
Un agent qui reprend ce chantier ne peut pas supposer que `HEAD` lui
appartient : le vérifier avant de committer, et **un seul agent à la fois sur
`main`**. La session `opencode` a été arrêtée le 18.

**Chemin écarté — ajouter `npm test` au pre-commit.** Deux minutes à chaque
commit, sur un dépôt dont la règle est « un commit par étape » : la porte
serait contournée au `--no-verify` dès le deuxième jour. La bascule est le
dernier point de passage avant qu'une image parte en ligne ; c'est là que la
porte tient.

**Contradiction (T5.1 / T5.3) — les listes d'exclusion en nommaient trois
sur cinq.** Le plan protégeait `recette@`, `recette-totp@` et `diffuseur@`,
« les seuls comptes non-personnes de l'annuaire » (constat T1.1). Ils sont
cinq : `sisadmin@` n'existait pas au moment du constat — il naît en T1.3 —
et `admin@` avait simplement été oublié. Tel qu'écrit, T5.3 balayait les
**deux administrateurs** dans la bascule des rôles : `admin@` perdait le rôle
Admin natif (la main machine de Stalwart sur `mail.mpstar.ma`) et `sisadmin@`
son rôle maison `admin` — c'est-à-dire la seule porte du tableau de bord
depuis T3.2. La doctrine des deux administrateurs serait tombée au moment
même où le chantier la met en service. Listes corrigées au plan.

Protection de fond ajoutée avec : **le script de bascule part de la liste des
personnes, jamais de la liste des comptes.** Une liste d'exclusion est un
rattrapage — elle oublie ce qu'on n'a pas pensé à y mettre, et c'est
exactement ce qui vient d'arriver. Un compte sans ligne « personne » n'est
pas un compte à basculer : l'oubli devient impossible au lieu d'être réparé.

**Réponse (18 sept.) — les mots de passe des comptes hérités : l'inscription
n'active rien, l'invitation est une intention.** Sadik tranche, et referme la
Question restée ouverte depuis le 17 (que T5.4 avait en fait déjà tranchée au
plan sans que le journal la close) :

- après inscription, **les données entrent en base SIS et les comptes restent
  inactifs** — muets, `credentials: {}` ; 240 des 246 le sont aujourd'hui ;
- **l'invitation se fait par intention**, jamais par effet de bord d'un
  import ; **par lot et par ligne**, les deux portées ;
- elle part **sur l'adresse secondaire** — la seule que la personne sait déjà
  relever, puisque son adresse du centre est précisément ce que l'invitation
  lui ouvre.

Conséquence constatée sur les listes de rentrée : **3 personnes sur 229 n'ont
pas d'adresse secondaire** (194 élèves sur 195, 32 enseignants sur 34). Elles
sont non invitables par cette voie ; l'écran doit les rendre comme telles
plutôt que de perdre l'envoi en silence. Porté en T5.4 et T4.4.

**Réponse (18 sept.) — `admin@mpstar.ma` : admin natif de Stalwart, hors
circuit de l'applicatif.** Sadik confirme et referme la Question du 17. Le
compte garde son rôle Admin built-in, reste seul sur le dashboard Stalwart de
`mail.mpstar.ma`, et **n'entre pas dans l'applicatif** : il n'administre pas
le socle, n'ouvre pas son tableau de bord, ne porte aucun rôle maison.

**Chemin écarté (18 sept.) — rendre à `admin@` le pouvoir d'accorder le rôle
`admin`.** Proposé dans la session pour réparer le secours (voir la Question
ci-dessous), en ajoutant au built-in `e` les 15 permissions d'écriture
temporelle : la garde `can_grant_permissions` aurait alors laissé `admin@`
accorder le rôle maison `admin` sans jamais le porter. **Écarté par Sadik**,
et la raison vaut mieux que l'astuce : accorder un rôle applicatif *est* un
acte de l'applicatif. Un compte hors circuit qui distribue les droits du
circuit n'en est plus dehors — il y entre par la porte de service. La
séparation se tient par ce qu'`admin@` ne peut pas faire, pas par ce qu'il
s'abstient de faire.

**Correction d'un constat de cette session.** J'ai écrit que « le secours par
`admin@` est cassé ». C'est trop large. Le rôle built-in `e` porte
`sysAccountPasswordUpdate`, `sysAccountPasswordGet`, `sysAccountCreate/
Update/Destroy` : un mot de passe n'est pas une permission, et
`can_grant_permissions` ne s'y applique pas. Un mot de passe de `sisadmin@`
**perdu** se repose donc depuis Stalwart, sans toucher à l'applicatif — reste
à confirmer sur un compte jetable que la garde ne se déclenche pas à l'update
d'un compte porteur d'un rôle qu'`admin@` ne peut pas accorder. Ce qui est
hors de portée d'`admin@`, et le reste par décision : **créer un nouveau
porteur du rôle `admin`**.

**Question (en attente) — qui secourt `sisadmin@` s'il disparaît ?** Le mot de
passe perdu se repose (ci-dessus). Le compte détruit, ou le besoin d'un second
administrateur applicatif, ne se règlent plus par `admin@` — c'est désormais
une décision de l'applicatif, et FOUNDATIONS la pousse dans le même sens
(décision 6 : « aucun compte d'administration unique »). Trois voies : un
**second compte applicatif** porteur du rôle `admin`, credentials en pli
scellé ; le **cumul du rôle sur un compte de personne** (écarté chez cpge pour
`boujaida.sadik`, resté `tutor`) ; ou **assumer le porteur unique** et
documenter la reprise. À trancher avant la mise en service (`1.xx`), pas
avant le lot 4.

**Constat (18 sept.) — le secours de `sisadmin@` : ce qu'`admin@` peut, et ce
qu'il ne peut pas.** Éprouvé sur l'instance, comptes jetables créés puis
détruits (annuaire et base SIS revérifiés vides après coup). Le sujet a dû
être créé **au nom de `sisadmin@`** — `admin@` n'y arrive pas, c'est l'objet
du second point.

- **Un mot de passe perdu se repose.** `admin@` a reposé la credential d'un
  compte **porteur du rôle maison `admin`** (`update Account <id> --field
  credentials=…`) : accepté, le nouveau mot de passe ouvre `/jmap/session`
  (200), et **le rôle survit à l'opération**. La garde
  `can_grant_permissions` ne se déclenche pas sur une écriture de credential :
  un mot de passe n'est pas une permission. Le secours du cas courant tient,
  sans qu'`admin@` entre dans l'applicatif.
- **Un porteur ne se crée pas.** `admin@` s'est vu refuser la création d'un
  compte portant le rôle `admin` **et** l'octroi de ce rôle à un compte
  existant, avec le même message : *« You are not authorized to grant
  permissions: jmapCalendarEventCopy, jmapCalendarEventDestroy,
  jmapCalendarEventUpdate, jmapCalendarEventCreate, jmapCalendarDestroy and
  10 more »* — les 15 identifiants d'écriture temporelle retirés à l'étalon en
  T1.2, que le rôle maison ré-active et qu'`admin@` ne porte donc plus.

Ce constat borne la Question du secours ci-dessus : elle ne porte plus que sur
la **disparition** du compte ou le besoin d'un **second** administrateur
applicatif, jamais sur l'oubli d'un mot de passe.

**Constat (18 sept.) — un secret d'admin Stalwart voyageait dans le conteneur
du socle.** le mot de passe d'administration de Stalwart vivait dans `azcpge.env`, que
`docker-compose.deploy.yml` injecte **entier** dans le conteneur `azcpge` —
alors qu'**aucune ligne du socle ne le lit** (vérifié sur tout l'arbre : seules
des mentions de documentation). Le socle s'authentifie toujours au nom de qui
agit ; il n'a jamais eu besoin de la main machine de Stalwart. Un `printenv`
dans un service exposé rendait donc les clés du serveur de courrier.

Le secret vit désormais dans un fichier du coffre (hors dépôt, `600`, ignoré par
git), qu'aucun `env_file` n'injecte et que seul un humain — ou l'agent — lit au
terminal. Règle inscrite dans AGENTS.md : **`azcpge.env` ne porte que ce que le
code lit** ; avant d'y ajouter une variable, la question est « le code
la lit-il ? ». Le conteneur ne s'en débarrasse qu'au prochain recyclage :
l'environnement se fige au démarrage.

**Constat (T4.1, 18 sept.) — `staff` et `superStaff` posés, et le piège de
l'ordre vérifié désamorcé.** Sadik relève leur absence au dashboard Stalwart.
Elle était voulue : § 5 ouvre le plan sur le piège qui dicte l'ordre des lots —
`sysAccountQuery` **était** la sonde d'admin du webmail, et `staff` doit porter
cette permission pour lire l'annuaire dans l'écran Inscriptions. Poser `staff`
avant la bascule T3.2 aurait donné le tableau de bord de Bulwark à toute la
scolarité. Le lot 3 est déployé depuis ce matin, la sonde ne mentionne plus
`Account/query` nulle part : le verrou est levé, T4.1 s'ouvre.

Contenus posés (§ 4), **au nom de `sisadmin@`** — `admin@` ne peut pas accorder
le bloc temporel (constat du jour) :

| rôle | base | contenu propre | temporel effectif |
| --- | --- | --- | --- |
| `staff` (m) | `b` amputé | 15 temporels ré-activés + `sysAccountGet/Query`, `sysDomainGet/Query`, `sysRoleGet/Query` | 15/15 |
| `superStaff` (n) | `staff` | `sysAccountCreate/Update/Destroy`, `sysAccountPasswordGet/Update` | hérité |

Les 26 identifiants ont été confrontés à `describe Permission` avant la pose —
26/26 reconnus. L'héritage se lit aux **permissions effectives**, pas au
contenu propre : `superStaff` déclare 5 permissions et en porte 242.

**Épreuve immédiate (T4.1) — passée**, jetables créés puis détruits (annuaire
revérifié à 246 comptes, base SIS à 0) :

- `staff` → `{roles:["staff"], ecrans:{fiche:{consulter:lecture},
  inscriptions:{consulter:lecture}}}` et **`stalwartAdmin: false`** — alors
  qu'il porte `sysAccountQuery`. C'est la preuve vivante que la bascule de la
  sonde tient : sous l'ancienne, toute la scolarité serait entrée dans le
  tableau de bord ;
- `superStaff` → `inscriptions:{consulter:lecture, ecrire:ecriture}`,
  `import:{consulter:lecture, ecrire:ecriture}`, `stalwartAdmin: false`. La
  **distinction consulter/écrire se lit** — sans le correctif du RBAC de cette
  nuit, elle se serait repliée en un « ecriture » plat et le garde du lot 4
  n'aurait rien eu à interroger ;
- `staff` **crée un événement de calendrier** en JMAP (`CalendarEvent/set`
  create → `created`) : la matière du bouton « Synchroniser » de 0.03 existe.
  Le négatif est déjà au journal du 17 (jetable `eleve` : `Calendar/set` create
  → `forbidden`), et se relit dans les contenus : `eleve` et `tutor` portent
  0/15 du bloc temporel, par construction et non par réglage.

Ce qui fait de `staff`/`superStaff` les seuls porteurs de l'écriture
temporelle — donc les seuls à pouvoir pousser **et révoquer** les événements
du SIS — tient à la forme de l'amputation T1.2 : un retrait de liste, jamais
un `disabledPermissions`. Un refus posé sur l'étalon aurait gagné à tout
niveau et rendu la ré-activation impossible. Le « non » des élèves et le
« oui » de la scolarité sont le même geste, vu des deux côtés.

## 2026-09-19

**Contradiction (T3.3) — le module inventait sa navigation.** Sadik relève que
le cahier des charges veut que `sis` et `lms` reprennent **le code visuel de
Bulwark**, et que le squelette ne s'y conformait pas : il rangeait ses écrans
dans une barre de menu **horizontale**, quand les modules dont l'usage est le
plus proche du SIS — Mail et Contacts — portent le leur dans une **barre
latérale**. Un module maison qui invente sa navigation se signale comme pièce
rapportée, ce qu'un fork ne doit pas produire. Amendement porté au plan
(§ 4bis), et il vaut pour 0.03.

**La convention reprise, et d'où elle vient.** Le motif est celui de
`components/layout/sidebar.tsx` : chevron `ChevronDown`/`ChevronRight`,
libellé `text-sm font-semibold`, sections pliables. Les **thèmes** viennent de
cpgesis (`features/coquille/nomenclature.tsx`, `SECTIONS`), qui les a éprouvés
à l'usage : *Ma scolarité*, *Mes classes*, *Le temps*, *Classes*, *Équipe*,
*Le trimestre*, *Le centre*, *Moi*. Le périmètre 0.02 n'en active que deux —
**L'annuaire** (Inscriptions, Import) et **Moi** (Ma fiche) ; les autres
viennent avec les écrans du métier. C'est l'un des points où le plan autorise
expressément à lire `/opt/cpge` (borne du 17 sept.).

**Règle reprise avec les thèmes**, parce qu'elle corrigeait un défaut du
projet précédent — *une page existait qu'aucun menu n'annonçait* : **tout
écran qu'un rôle peut servir apparaît dans la barre**, et un thème dont aucun
écran n'est permis ne se rend pas du tout. Cacher ne fait pas interdire — le
RBAC d'écran vérifie derrière, action par action — mais rien ne s'y promet qui
n'existe pas.

**Chemin écarté — réécrire les 27 locales avec `json.dump`.** Deux fois : le
diff faisait 98 000 lignes. Les fichiers de traduction sont en **CRLF**, et
une réécriture Python les convertit en LF — chaque ligne change. L'insertion
se fait donc par expression régulière, en lisant et écrivant avec
`newline=''`. Résultat attendu : **81 lignes, trois par locale**. À retenir
pour toute retouche de `locales/`.

**Écart assumé (T4.2) — un seul `x:Account/query` plutôt qu'une requête par
adresse.** Le plan décrit la liaison comme « `x:Account/query` (`name` +
`domainId`) → `x:Account/get` », ce qui se lit naturellement comme une paire
de requêtes **par personne**. Pour un tableau de 229 lignes, ce serait 229
allers-retours JMAP à chaque rendu. L'implémentation demande donc **une fois**
les comptes individuels du domaine, puis apparie localement par adresse. Le
résultat est le même — l'annuaire reste constaté, rien n'est recopié en base —
mais le coût passe de N à 1.

Ce que l'écart suppose, et qu'il faudra surveiller : l'annuaire du centre
tient dans une réponse (246 comptes aujourd'hui). Le jour où il ne tiendra
plus, c'est la pagination de `x:Account/query` qu'il faudra, pas un retour aux
requêtes unitaires.

**Constat (T4.2) — le garde éprouvé en ligne.** Compte jetable portant
`eleve` (créé, éprouvé, détruit ; annuaire revérifié à zéro reste) :
`/api/sis/session` rend `{roles:["eleve"], ecrans:{fiche:{consulter:"lecture"}}}`,
et `/api/sis/personnes` rend **404 « Introuvable »**. C'est la règle de cpgesis
tenue à la lettre : hors de portée est introuvable, pas refusé — un 403
confirmerait que l'écran existe. Sans session : 401, le seul cas où l'on dit
ce qui manque, parce que la réponse attendue est « reconnecte-toi ».

**Constat — le lot 3 de 0.01 paie dès son premier usage.** Les quinze clés de
l'écran Inscriptions se sont écrites dans **deux fichiers, trente lignes**. La
même opération valait 27 fichiers et quatre cents lignes la veille.

**Arbitrage (19 sept.) — le nom de connexion, et le seul alias toléré.** Sadik
pose : le nom de connexion est l'adresse entièrement qualifiée
(`nom.prenom@mpstar.ma`) ; le seul alias toléré à la fenêtre de connexion est
`nom.prenom` ; et les rôles `eleve`/`tutor` perdent le droit aux alias.

**Constat qui décide de l'implémentation — Stalwart refuse la partie locale
seule.** Vérifié sur l'instance : `sisadmin@mpstar.ma` → 200,
`sisadmin` → **401**. Le raccourci ne peut donc pas venir du serveur ; il est
posé par le socle, dans `login()` du store — **le point de passage unique** de
tous les chemins de connexion (formulaire, ajout de compte). Le domaine du
centre devient un réglage (`LOGIN_DOMAIN`), jamais une constante du code : la
même raison que pour le fuseau. La configuration n'est consultée **que** si la
saisie n'a pas d'« @ » — une adresse qualifiée, le cas ordinaire, ne paie pas
un aller-retour.

**Nuance sur la demande, relevée à la vérification.** L'énumération des
permissions n'en contient qu'une seule qui touche aux alias :
`authenticateWithAlias` — « se connecter *avec* un alias », et non « en
définir un ». **`eleve` et `tutor` ne pouvaient déjà pas en définir** : cela
demanderait `sysAccountUpdate`, qu'ils n'ont pas. Ce qu'ils pouvaient, c'est
s'en servir pour ouvrir une session, par héritage de l'étalon. C'est donc cela
qui est retiré — et c'est bien ce que la règle exige : *le seul alias toléré
est `nom.prenom`*.

**Amputation faite comme celle de T1.2 — par retrait de liste.** L'étalon `b`
passe de 223 à 222 permissions. `eleve`, `tutor`, `staff` et `superStaff` la
perdent par héritage ; `admin` (i) la conserve, l'ayant **énumérée**. Rien n'en
dépendait : aucun compte de l'annuaire ne porte d'alias aujourd'hui. La règle
tient désormais par ce que le serveur refuse, pas seulement par ce que le
formulaire arrange.

**Question (en attente) — `admin` garde `authenticateWithAlias`.** Il l'a par
énumération, et la demande ne visait que les élèves et professeurs. Faut-il
l'en priver aussi, pour que « le seul alias toléré est `nom.prenom` » vaille
sans exception ? Sans objet tant qu'aucun alias n'existe dans l'annuaire.

**Contradiction (T4.4) — `aliases += mail secondaire` n'est pas
implémentable.** Le plan fait pousser l'adresse personnelle en alias du compte.
Or un alias Stalwart est une adresse **du domaine** (`list<EmailAlias>`,
formée `name@domain`) : `zoe@exemple.fr` n'en est pas une. L'adresse
secondaire reste donc en base SIS, où elle sert à ce pour quoi elle existe —
**porter l'invitation**. Le schéma le disait déjà ; le plan ne l'avait pas
suivi.

**Constat (T4.4) — trois formes apprises du schéma que le serveur publie.**
La poussée a rendu `invalidPatch` deux fois. `stalwart-cli describe Account`
donne les trois réponses :

- `domainId` est un **identifiant** (`"b"`), pas le nom du domaine — il se
  résout par `x:Domain/query` ;
- `memberGroupIds` est un **ensemble sérialisé en carte** (`{"b": true}`),
  comme les `roleIds` ;
- `Account` a deux **variantes**, `User` et `Group` : `@type` porte la
  variante, pas le nom de l'objet. `"@type": "Account"` est refusé. Et la
  variante **ne revient pas à la lecture** sans être demandée dans
  `properties` — c'est pourtant le seul moyen de distinguer une personne d'une
  classe dans une même liste (237 `User`, 9 `Group` sur l'instance).

**Contradiction de méthode — j'ai deviné au lieu de lire.** Bloqué sur le
`@type`, j'ai essayé quatre valeurs en boucle sur l'instance de production
jusqu'à ce qu'une passe. Sadik a interrompu : *« La doc en priorité, c'est la
règle. »* Elle est écrite dans AGENTS.md, et elle avait déjà servi le 17 sept.
à corriger une page de doc hallucinée. Deux dégâts : un compte parasite laissé
dans l'annuaire (détruit depuis), et surtout rien d'appris — la réponse était
dans `describe Account`, que j'avais lancé mais en n'y cherchant que des noms
de champs, sans lire son en-tête « Variants: User, Group ». **Lire la sortie
entière d'un `describe`, pas les lignes qu'un `grep` rapporte.**

**Constat (T4.4) — l'invitation ne s'écrit qu'une fois le courrier parti.**
L'ordre des trois gestes n'est pas indifférent : poser la credential, expédier,
**puis** marquer `invitee`. Marquer avant, c'est perdre la trace d'un envoi qui
a échoué — et l'écran affirmerait « invitée » à quelqu'un qui n'a rien reçu.
Une reprise repose simplement un mot de passe neuf, ce qui est sans danger.

**Chemin écarté (T4.4) — `AccountPassword` pour inviter.** L'objet existe et
porte `secret`, mais son schéma dit `currentSecret` : c'est le **self-service**,
il exige le mot de passe courant. Inviter quelqu'un d'autre passe donc par
`x:Account/set` et le champ `credentials`, dont la forme est celle consignée
dans AGENTS.md le 17 sept.

**Constat (T4.4) — le chemin d'envoi est repris du fork, pas inventé.**
`lib/jmap/client.ts` expédie déjà par `Email/set` puis `EmailSubmission/set`
avec `emailId: '#<création>'` : c'est ce qui tourne en production tous les
jours. Le reprendre évitait d'inventer une forme que le serveur aurait
refusée — la leçon du `@type` de ce matin, appliquée avant d'en payer le prix.

**Contradiction trouvée dans mon propre code (T4.5).** La fiche joignait
`attributs_valeurs` sur la seule définition, sans la personne : **la fiche de
soi aurait montré la valeur de n'importe qui**. Corrigé dans la jointure — la
portée se pose là, pas après. C'est précisément ce que les épreuves d'attaque
doivent attraper, et c'est une relecture qui l'a attrapé avant elles.

**Constat (T4.6) — les épreuves d'attaque interrogent les routes, pas les
écrans.** Sept épreuves, dans l'esprit de `attaque.test.ts` de cpgesis : un
`eleve` n'atteint ni la liste, ni l'inscription, ni l'invitation, ni les
classes ; un `staff` qui consulte n'écrit pas ; sans session, tout rend 401.
Chacune vérifie **en plus** que la base n'a pas été ouverte : une route qui
interroge la base avant de refuser a déjà laissé passer quelqu'un.

**Constat (T4.4) — l'envoi a révélé une capacité manquante, et un défaut de
conception dans mon aide.** La première invitation a échoué sur un code
`inconnu`. Cause : `serverStalwartJmap` déclarait une liste de capacités
**fixe** — le cœur et `urn:stalwart:jmap` — sous laquelle `Email/set` et
`EmailSubmission/set` n'existent pas. Les capacités se passent désormais à
l'appel, la liste de gestion restant le défaut : **une route d'annuaire n'a
aucune raison de réclamer le droit d'expédier.** Élargir la constante commune
aurait donné ce droit à tout le module pour servir un seul appel.

Au passage : mon `catch` traçait le refus sans le journaliser, si bien que
l'écran disait « inconnu » et que les journaux ne disaient rien. La cause va
maintenant au journal d'application, le code à l'écran.

**Constat (T4.4) — chaîne complète éprouvée en ligne.** Inscrire → pousser →
inviter, avec un envoi réel reçu dans la boîte du destinataire (sujet « Votre
accès à mpstar.ma », adresse et mot de passe initial dans le corps). Les
refus se comportent comme voulu, ligne à ligne : `sans_adresse` pour qui n'a
pas de canal, `sans_compte` pour qui n'a pas encore été poussé — et dans les
deux cas **l'état en base reste `jamaisInvitee`**, ce qui est exactement la
promesse. Jetables détruits, annuaire et base recomptés.

## 2026-09-19 — lot 5

**Ordre inversé (T5.2 avant T5.1).** Les inscriptions référencent des classes ;
les classes viennent de la reprise. L'import CSV ne pouvait donc pas passer en
premier.

**Le dump n'a pas de `CREATE TABLE`** (`pg_dump --data-only`) et ses `COPY` ne
nomment pas leurs colonnes. L'ordre vient des migrations cpgesis
(`packages/db/src/migrations/`), pas d'une supposition. Deux pièges : `sub`
(courtier) est en 6ᵉ position et se jette ; `groupe_tp` a été ajouté par
`ALTER`, donc il est en **dernière** position, pas à sa place logique.

**`parametres` est vide dans le dump**, contrairement à ce que le plan
annonçait. Sans effet : la migration `0001` sème déjà `fuseau`.

**Le CSV de rentrée n'apporte rien cette année.** Sa colonne `MAIL` est
l'adresse **personnelle** (recouvrement nul avec les 229 adresses du centre du
dump), et le dump porte déjà 228 adresses secondaires sur 229 ainsi que les 194
inscriptions 2026-2027. L'écran d'import reste construit comme outil des
rentrées suivantes, pas comme source de celle-ci.

**Reprise appliquée** : 229 personnes, 9 classes, 194 inscriptions, 69
affectations, 3 trimestres. Épreuve de structure toujours verte.

**Bascule des rôles appliquée** : 229/229. Répartition finale — 195 `eleve`,
34 `tutor`, 1 `staff`, 1 `superStaff`, 1 `admin`, 9 groupes, `admin@` natif.

**Correspondance `MP*` ↔ groupe `mps`.** La classe se nomme `MP*`, son groupe
Stalwart `mps`. Normaliser en minuscules ne suffit pas : il faut `*` → `s`.
À tenir dans la poussée par classe.

**Question (en attente) — `elhaddad.rim` et `essekhyry.meryem`.** Le plan les
nomme scolarité (`staff`), mais elles n'ont **aucune fiche** dans les données
2026-2027 : le script partant des personnes ne les touche pas, elles restent
sur l'étalon nu, donc sans accès au SIS. Leur créer une fiche, ou acter
qu'elles ont quitté le centre ?

**Question (en attente) — le compte `temoin`.** Créé le 9 sept., description
« Compte temoin », muet, sans fiche. Cinquième compte non-personne, absent des
listes du plan. À nommer dans les exclusions, ou à détruire.

**T5.1 — l'import lit, simule, puis écrit.** Deux appels : le premier rend
toutes les lignes avec leur motif de refus, le second n'écrit que les lignes
sans reproche. Aucune destruction implicite : une personne absente du fichier
reste inscrite.

Refus couverts : nom ou prénom manquant, adresse impossible à former, compte de
service, doublon dans le fichier, adresse déjà prise, classe inconnue. Le
lecteur **ne s'arrête pas à la première erreur** — corriger 194 lignes une par
une est impraticable.

La colonne `MAIL` du fichier est l'adresse **personnelle** ; l'identité reste
`nom.prenom@domaine`, formée par le socle.

**Piège écrit en dur, corrigé.** Le BOM était un caractère littéral dans une
expression régulière — `no-irregular-whitespace` l'a attrapé. Écrit `﻿`.

**Contradiction (T5.1) — ma règle d'adresse ne reproduisait pas celle du
centre.** La simulation de l'import sur le vrai fichier de rentrée a rendu 60
lignes « prêtes » sur 194, au lieu de 194 « déjà inscrite » : elles auraient
créé 60 doublons rattachés à aucun compte.

Cause : `sansAccent` remplaçait espaces et ponctuation par un tiret
(`el-amrani.anass`), quand l'annuaire les **supprime** (`elamrani.anass`).
Vérifié sur les 229 adresses réelles : suppression **229/229**, tiret 165/229.
Les prénoms composés et les noms en deux mots sont la moitié du centre.

Corrigé, et l'épreuve qui affirmait le tiret est refaite — elle tenait la
mauvaise règle. **La règle se constate sur les comptes existants ; elle ne se
choisit pas.**

**Réponse (19 sept.) — activations, création, suppression.** Sadik tranche les
deux Questions et en ajoute une charge :

- `bakal.najia` (superStaff) et `idbarka.achraf` (staff) : activés, mot de
  passe réinitialisé et envoyé sur leur adresse personnelle ;
- `elhaddad.rim` et `essekhyry.meryem` restent **inactives, sans changement** —
  elles n'ont pas de fiche, donc ni rôle ni credential ;
- le compte `temoin` (héritage, muet, sans fiche) est **supprimé** ;
- **MOUHTAJ Hamza** créé, poussé, activé — `superStaff`.

**Règle ajoutée — `NOM` en capitales, `Prénom` capitalisé** (première lettre de
chaque prénom, et elle seule ; le tiret ne sépare pas deux prénoms). Tenue aux
trois points d'écriture : route d'inscription, lecteur d'import, description
poussée dans l'annuaire. Existant conformé : 229 personnes, 25 lignes touchées,
**aucune adresse déplacée** — l'adresse se forme en minuscules sans
ponctuation, elle ignore la casse. C'est ce qui rendait la conformation sûre.

**Contradiction évitée — la poussée rétrogradait les fonctions.** Le rôle se
déduit du métier (affectations → `tutor`), mais rien dans le métier ne dit
qu'on dirige : la correspondance vivait en dur dans `basculer-roles.mjs`, et la
route de poussée ne la connaissait pas. Pousser `bakal.najia` depuis l'écran
l'aurait passée de `superStaff` à `eleve`. La correspondance vit désormais dans
`parametres.fonctions`, lue par les deux chemins — et nommer quelqu'un ne
demande plus de déploiement.

**Contradiction (intégration) — `sis` montait le rail sans son contrat.**
Symptôme relevé par Sadik : le « + » des applications disparaît en vue SIS.
Cause : le module rendait `NavigationRail` en lui passant `collapsed` et rien
d'autre, là où Contacts, Agenda et Fichiers passent huit props et montent
trois pièces autour (`useSidebarApps`, `SidebarAppsModal`, `InlineAppView`).
Manquaient donc aussi le quota, l'état push, la déconnexion et l'ouverture
d'une application en place.

Corrigé, et **verrouillé par une épreuve qui compare `sis` à un module
d'amont** plutôt qu'à une liste écrite à la main : le jour où l'amont ajoute
une prop, c'est elle qui le dira. C'était la crainte exacte de Sadik — un
écart qui ne se voit qu'à l'usage, module par module.

**Contradiction (outillage, 19 sept.) — l'invocation du CLI Stalwart.** Deux
écarts entre AGENTS.md et la machine, tous deux fatals en silence :

- le binaire n'est pas `/opt/mail/bin/stalwart-cli` mais
  `/opt/mail/bin/stalwart-cli-x86_64-unknown-linux-gnu/stalwart-cli` ;
- l'identité Basic est `admin@mpstar.ma`, **adresse entière** — `admin` nu rend
  401, et le CLI le déguise en `warning: failed to refresh schema` suivi d'un
  `error: authentication failed` par objet, qui se lit comme un problème de
  schéma.

La v1.0.12 prend `--url/--user/--password` (ou `STALWART_URL`/`STALWART_USER`/
`STALWART_PASSWORD`), `get <Objet> <id> --fields`, `delete <Objet> --ids a,b,c`
en **virgules**. AGENTS.md corrigé.

**Question (recette, 19 sept.) — la table des inscriptions au doigt.** À
375 px la page ne déborde pas, mais la table fait 855 px dans un cadre de
342 : huit colonnes qui défilent horizontalement dans le cadre. Le pattern est
contenu et licite ; reste à Sadik de dire s'il est tenable au doigt, ou s'il
faut une forme en cartes sous un seuil. Les trois autres écrans (formulaire,
fiche, import) tiennent sans défilement.

**Contradiction (secrets, 19 sept.) — la migration avait laissé un double.**
Une copie de travail d'`azcpge.env`, antérieure au 18 sept., survivait hors
`/opt/secrets` et portait encore le mot de passe d'administration de Stalwart — la ligne que la
migration avait justement retirée du fichier injecté. Détruite. Le déplacement
d'un secret n'est fini qu'une fois ses copies de travail recherchées : la
source a bien bougé, les doubles restent où ils sont.
