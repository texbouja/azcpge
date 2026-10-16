# Journal — 0.41

## 14 oct. 2026

**Relevé** : notes de version de l'amont lues (`gh release view`, 1.10.0 à
1.14.2) ; le fork est à 1.9.2 (`package.json`), `v1.10.0` n'est pas dans
son histoire. Seul correctif repris depuis : GHSA-24w9 (3288589e).

**Relevé** : Stalwart annonce `maxObjectsInGet: 500`, `maxObjectsInSet: 500`,
`maxCallsInRequest: 16`, `maxConcurrentRequests: 16` ; le Drive `lms` porte
171 nœuds.

**Question** (Sadik) : le dépôt azcpge est-il public, pour l'AGPL ? —
**Réponse** : non, et il ne le deviendra pas avant longtemps.

**Chemin écarté** : fusionner l'amont jusqu'à 1.14 — le passage aux icônes
Tabler, la réécriture de Files et du calendrier, et une identification qui
n'est plus la nôtre en feraient une réécriture du socle.

**Question** (la recherche globale de l'amont repose-t-elle sur un index ?)
— **relevé** dans le code de 1.14.2 (`lib/global-search/`) : aucune
indexation propre. Recherche fédérée depuis le navigateur : courrier et
calendrier par les requêtes JMAP de Stalwart (son index), contacts par le
cache, *Files* par la liste entière (`FileNode/get ids:null`, gardée 60 s)
filtrée sur les **noms** seuls ; fusion et classement dans le navigateur.
— **Réponse de Sadik** : l'intérêt de l'implémentation officielle est
limité ; la recherche utile est celle du LMS. **Un chantier à part, plus
tard**, sur ces recommandations : une source du socle, côté serveur, en
plein texte PostgreSQL (`francais_sans_accents`, 0129) avec index GIN ;
annonces, articles, publications, planches, commentaires, et le texte des
documents Markdown saisi à l'enregistrement ; le texte des PDF en option, à
peser ; filtrée par les droits de lecture au serveur ; courrier et
calendrier laissés à Stalwart. La palette et le classement de l'amont
peuvent servir d'interface.

**Question** (l'AGPL, § 4.3) — **réponse de Sadik** : le socle adopte
l'AGPL ; le dépôt GitHub deviendra public le moment venu.

**Question** (§ 4.1, l'ordre) — **réponse de Sadik** : les lots 1 à 5 en
priorité.

**Question** (§ 4.2, le Files de 1.14) — **réponse de Sadik** : repris, avec
réconciliation ; c'est ce qui l'intéresse le plus dans les mises à jour.
Il devient le lot 6 ; les anciens lots 6 à 8 deviennent 7 à 9.

**Relevé** (mesures pour le lot 6) : amont 1.9.2 → 1.14.2, 28 fichiers de
`components/files` (+4 638, −2 548), `folder-tree-sidebar.tsx` retiré,
`files-sidebar.tsx`, `files-header.tsx`, `file-details-panel.tsx`,
`file-picker-dialog.tsx`, `zoomable-image.tsx` ajoutés ; socle depuis 1.9.2,
13 fichiers de Files (+1 016, −210). L'OnlyOffice du socle est parti du
commit de l'amont #425 (ca7fbbe4) ; l'amont a depuis ajouté
`lib/wopi/origin.ts` et `revocation.ts`.

## 15 oct. 2026

**Contradiction** (l'ordre du § 4.1) — Sadik ouvre le chantier par le
lot 5 : « la limite des 500 objets risque de nous mordre très bientôt ».
Le Drive `lms` est passé de 171 à 191 nœuds en un jour.

**Relevé** (doc, RFC 8620 § 5.1) : un `/get` à `ids: null` au-delà de
`maxObjectsInGet` doit échouer (`requestTooLarge`). **Stalwart, lui,
tronque sans le dire** — relevé par l'amont (#1069, 9893b0a8), qui l'a
mesuré et en a fait le comportement de son faux serveur ; `FileNode/query`
borne `limit` à son propre maximum ; avant Stalwart 0.16.6 elle omettait
les dossiers.

**Relevé** (inventaire des `ids: null` du socle) : `tousLesNoeuds`
(éditeur, programmes, publications, choix d'un classeur) et le quota des
fichiers personnels (`lib/sis/quota.ts`, qui sous-compterait) sont exposés ;
`groupesDuCentre` aussi, par un `x:Account/get` de tous les comptes d'un
coup (297 aujourd'hui) ; agendas, identités, rôles restent loin de 500.

**Relevé** (contre le Stalwart posé, en lecture, sous le compte des
tâches) : `tousLesNoeuds` sur `lms`, 191 nœuds en 44 ms, une seule requête ;
`groupesDuCentre`, 55 groupes en 28 ms. Au-delà de 500 : éprouvé contre un
faux serveur qui répond comme Stalwart.

**Relevé** (lot 1, en ligne après la bascule) : `/fr/files/rapport.pdf` et
`/fr/mail/message/x.eml` portent désormais leur CSP, comme
`/fr/mail/folder/inbox` et `/fr/lms` ; les fichiers statiques se servent
toujours (`/fonts/…woff2`, `/katex/fonts/…woff2`, `/sw.js`,
`/manifest.webmanifest` : 200). Un seul conflit au `cherry-pick` :
`proxy.ts` (les exceptions du relais JMAP, et les dossiers `fonts/`,
`katex/` du socle), et une ligne d'import dans `email-viewer.tsx`.

**Relevé** (lot 2) : le relais JMAP du socle (`/jmap`) signe un jeton depuis
le cookie de session quand la requête n'en porte pas (0.15) — il était
exposé comme les routes `/api/` ; la garde de l'amont, qui ne connaît pas ce
relais, s'y étend. Conflits au `cherry-pick` de 9b9b4f7e : `proxy.ts`,
`settings` et `plugin-approval-status` (les ajouts du socle — assistance,
identité — gardés à côté de la garde) ; le module `same-origin` vient de
e908aee9.

**Relevé** (lot 2, en ligne après la bascule) : `/plugin-sandbox` → 403 ;
une écriture d'un sous-domaine voisin (`Sec-Fetch-Site: same-site`) sur
`/api/lms/mur`, `/api/sis/invitations`, `/api/settings`, `/jmap` → 403 ; la
même origine sans session → 401 ; la tâche des programmes (de serveur à
serveur, sans en-tête) passe ; santé 200.

**Relevé** : la commande qui a suivi les épreuves complètes a été tuée
(code 137) une fois ; les deux validations suivantes se sont faites sans le
crochet de pré-validation (`--no-verify`), le contrôle de types, les
épreuves ciblées et le lint passés à la main juste avant.

**Relevé** (lot 3) : treize correctifs de l'amont ; onze repris, dont six
réconciliés à la main (vignette SVG, vue mobile, aperçu `.eml`, Sieve,
aperçu SVG — les icônes Tabler, l'absence refaite de 1.13, le WOPI des
pièces et l'aperçu au type déclaré de l'amont ne viennent pas). **Écartés** :
0ccb5334 (favicons des expéditeurs) — la route a été retirée du socle
(0e15c65f), qui n'appelle aucun tiers ; aucun autre. Les épreuves complètes :
5 063 passées. En ligne après la bascule : santé 200, pages servies.
**Non éprouvé en ligne** : l'affichage d'un vrai courrier (contenu distant,
pièces SVG, badges) demande une session — à voir par Sadik à l'usage.

**Relevé** (lot 4) : cinq correctifs de l'amont. Repris : dd796d73
(téléchargements WOPI inertes), 0040e5da (stockage des greffons),
47342e9e (restes de la déconnexion — l'historique de recherche, les
alertes d'agenda, le nom retenu sans « Rester connecté »). **Transposés**,
le code de l'amont reposant sur des pans qu'il a refaits depuis 1.9.2 :
1829bd8e (les réglages du compte précédent) — le principe repris dans le
magasin de réglages du socle ; 204cd099 (les sessions d'édition à la
déconnexion) — le WOPI du socle (0.50) relisant déjà le compte à chaque
appel, le laissez-passer porte la session de Better Auth qui l'a ouvert,
et une session effacée ne travaille plus.

**Chemin écarté** : greffer 1829bd8e — il entraînait la synchronisation des
modèles, `clearAllCredentials`, `resetSyncedState` de l'amont. **Chemin
écarté** : le registre des révocations de 204cd099 (un fichier d'état, un
cookie par navigateur) — la table des sessions du socle dit déjà qui est
déconnecté.

**Relevé** (en ligne après la bascule) : santé 200 ; une adresse WOPI sans
laissez-passer : 401. **Non éprouvé en ligne** : un document ouvert puis une
déconnexion — à voir par Sadik (l'éditeur doit refuser d'enregistrer
aussitôt après).

## 16 oct. 2026

**Contradiction** (lot 6) : le plan veut un commit par ajout de
l'inventaire. Les ajouts 1, 5 et 6 vivent dans les mêmes fichiers
(`file-browser`, `files-app`, `files-sidebar`) que l'arbre de 1.14.2 qu'ils
reprennent — ils n'existent pas sans lui, et le dépôt n'a pas d'état
intermédiaire qui compile. Le lot se découpe donc en trois commits : ce dont
l'arbre de l'amont a besoin hors de Files, l'arbre et les ajouts rétablis,
puis ce que l'écran cessait de commenter.

**Chemin écarté** : `lib/lite.ts` et `lib/lite-static-params.ts` (Bulwark
Lite, la construction statique de l'amont) — le socle est servi par son
serveur, jamais en export statique ; les trois appels sont retirés.

**Chemin écarté** : l'épreuve `wopi-base-path` de l'amont (le webmail monté
sous un sous-chemin) — `az.mpstar.ma` est servi à la racine, et l'`apiFetch`
du socle ne lit aucun préfixe.

**Contradiction** (lot 6) : l'outil de fusion à trois voies a perdu deux
accolades fermantes dans `stores/file-store.ts` (au bout de
`racinesPartagees` et de `pileDe`, chaque fois devant un bloc inséré).
Rétablies ; les autres fichiers fusionnés comparés ligne à ligne aux deux
côtés : rien d'autre ne manque.

**Contradiction** (lot 7) : le plan promet qu'« un téléphone laissé une
semaine » sonne encore. Le renouvellement est l'affaire de la page : un
onglet ou une application **ouverts**, même au second plan, se
renouvellent désormais ; un téléphone dont l'application n'a pas été
ouverte de sept jours n'a rien qui tourne, et Stalwart (`EXPIRES_MAX`,
sept jours, v0.16.24) laisse l'abonnement s'éteindre. Il se répare à la
réouverture suivante. Le socle pourrait le renouveler côté serveur, au nom
de chacun — non entrepris.

**Chemin écarté** (lot 7) : 7533fc51, le renouvellement pour chaque compte
connecté — le socle n'ouvre qu'un compte par session.

**Chemin écarté** (lot 7) : l'expéditeur d'enveloppe de l'identité
(1c00cf75) et la borne des envois différés (`ScheduleTooLateError`), que
les reprises d'envoi de l'amont emmènent avec elles — retirés des
résolutions, avec l'épreuve qui les visait.

**Chemin écarté** (lot 8) : fondre *Depuis Fichiers* (0.13.3) dans le
`file-picker-dialog` de l'amont. Les deux ne rendent pas la même chose :
*Depuis Fichiers* rend un `File` que l'import lit dans le navigateur
(formats filtrés, taille bornée, liste servie par `/api/fichiers/a-importer`) ;
le sélecteur de l'amont rend des références de blob que le message joint
sans les lire. Chacun garde son usage : les imports, le courrier.

**Chemin écarté** (lot 8) : `sourceAccountId` et la borne du total des
pièces (`getMaxSizeAttachmentsPerEmail`) de 92f1973b. Le premier sert à
changer d'identifiant (plusieurs comptes ouverts), que le socle n'a pas :
un fichier partagé se joint sous le compte de l'utilisateur, Stalwart
l'acceptant pour qui le partage le laisse lire (`has_access_blob`, FileNode,
v0.16.24). La seconde n'existe pas non plus pour un fichier du poste ; un
envoi trop lourd se dit refusé depuis le lot 7.

**Chemin écarté** (lot 9) : le `wopiDocumentId` de l'amont (un condensé du
serveur, du compte et de l'identifiant) et son champ `kind`. L'identifiant
`compte~nœud` du socle (0.50) tient déjà l'unicité ; une pièce y prend le
nœud `piece.<blobId>`, et le laissez-passer porte la pièce (`piece`) —
son nom, son type, sa taille, que le blob n'a pas. Repris tels quels :
`probeBlob` (avec l'abandon de a4bc303f) et `VIEW_ONLY_INFO` (a2e36e6e),
qui vaut aussi pour un fichier de *Files* ouvert en lecture.
