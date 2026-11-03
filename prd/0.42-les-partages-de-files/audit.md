# 0.42 — L'audit avant décision

Sadik, 3 nov. 2026 : un audit à portée limitée — qu'aucun écran du LMS ou
du Mur ne soit privé de son contenu, qu'aucune donnée ne se perde (« on est
entré en production et des profs ont renoncé aux méthodes d'avant ») ; les
décisions croisées avec la documentation officielle ; les capacités de
partage et de bureautique poussées (versions, co-édition).

Relevés du 3 nov., en lecture seule, au nom du compte des tâches.

## 1. Ce que chaque écran lit, et avec quels droits

**Tout écran qui lit avec les droits de qui regarde perd son contenu le jour
où le partage se retire.** Il doit passer par le socle avant (plan, lot 3).

### 1.1 Dans le navigateur — le blob pris chez Stalwart avec la session

| écran | fichier | lit dans |
| --- | --- | --- |
| publication du LMS (pièces, document, liseuse, œil) | `components/lms/lms-publication.tsx` | `lms`, partage du dossier de la publication |
| cahier de textes (pièces) | `components/lms/lms-cahier.tsx` | `lms`, partage des pièces du cahier |
| carte de rapport de colle (élève, direction) | `components/lms/carte-de-rapport.tsx` | `lms`, partage de `Colles` ou de la pièce |
| planche en HTML | `components/lms/planche-html.tsx` | `lms`, dépôt de la séance |
| témoignages (Mur) | `components/lms/lms-temoignages.tsx` | `lms`, partage de `Témoignages` |
| sujets de concours (Mur) | `components/lms/lms-sujets.tsx` | `lms`, partage de `Sujets de concours` |
| suivi TIPE | `components/sis/tipe-suivi.tsx` | `lms`, partage du dossier TIPE |

### 1.2 Côté serveur — avec les droits de qui agit

| route ou module | ce qu'elle lit |
| --- | --- |
| `app/api/lms/publications/[id]` | les pièces montrées (leur blob) |
| `app/api/lms/publications/[id]/documents/[lien]/fichiers/[nom]` | les images d'un document publié |
| `app/api/lms/colles/planches`, `…/planches/enonces` | le dépôt de la séance |
| `app/api/lms/colles/mes-rapports`, `app/api/sis/rapports-de-colle` | les pièces incluses dans un énoncé |
| `lib/lms/enonces.ts` (`fichierDeLaPlanche`) → impression des rapports, rapport de colle | idem, pour Typst |
| `app/api/lms/blog/[id]/document/[nom]`, `lib/lms/copie-d-article.ts` | l'article et ses images |
| `lib/lms/sujets-proposes-en-base.ts` | le PDF d'un sujet proposé |
| `app/api/wopi/files/[fileId]/contents` | le document ouvert dans OnlyOffice |

**Déjà servi par le socle, sans partage** : les fichiers du Mur (annonces,
articles, tutoriels — `lib/lms/mur-fichiers.ts`, 0.66). Rien à faire.

### 1.3 Ce qui écrit avec les droits de qui agit

C'est le point que le plan sous-estimait. **Le professeur publie avec ses
propres droits** : le dossier de sa publication se crée dans
`professeurs/<prof>`, où le partage `TOUT` à son nom est ce qui l'y autorise
(« c'est Stalwart qui dit si l'auteur a le droit d'écrire là »,
`creerPublication`). De même le colleur dépose dans `Colles`, le
co-auteur écrit par son droit `ECRITURE`, l'élève dépose son TIPE. **Retirer
ces partages-là arrête la publication.** Deux voies : les garder (ce sont
alors des partages *Files* explicites, que *Files* montre à leur titulaire),
ou faire écrire le socle au nom du compte des tâches après ses règles,
comme le Mur.

### 1.4 Ce qui n'est pas un partage, mais en dépend

- les **portes `entrees/<groupe>`** (0.21) n'ouvrent aucun fichier : elles
  font entrer le compte `lms` dans la session d'un membre de groupe ; sans
  elles, un élève ne voit plus le compte `lms` du tout. Sans partage du LMS,
  plus besoin d'elles — mais seulement quand tout est servi par le socle ;
- la **co-édition OnlyOffice** d'une pièce de publication suit les droits
  du laissez-passer WOPI (`canWrite`), pris aujourd'hui aux droits Stalwart.

## 2. L'intégrité des données

**Chaque ligne qui désigne un fichier le trouve.**

| table, colonne | lignes | sans nœud dans `lms` |
| --- | --- | --- |
| `lms_publications.dossier` | 48 | 0 |
| `lms_pieces.noeud` | 90 | 0 |
| `colles_depots.noeud` | 107 | 0 |
| `lms_mur_fichiers.noeud` | 34 | 0 |
| `lms_articles.copie` | 15 | 0 |
| `cahier_pieces.noeud` | 12 | 0 |
| `tipe_pieces.noeud` | 8 | 0 |
| `lms_dossiers.noeud` | 213 | 0 |
| `banque_fichiers`, `banque_images` | 0 | — |

**Ce qui ne vit que dans le Drive** — 457 fichiers dans `lms`, dont 191 que
ne désigne aucune ligne :

| | fichiers | source de vérité |
| --- | --- | --- |
| `Témoignages/` | 131 | ***Files* seul**, depuis 0.62 ; sisadmin@ y rédige |
| `Sujets de concours/` | 40 | ***Files* seul**, depuis 0.64 |
| `Programmes/` | 10 | le corpus du dépôt, recopié la nuit |
| dossiers de publication orphelins | 10 | **aucune** — voir ci-dessous |

Les dix orphelins : des dossiers de publication sans ligne en base —
`boujaida_sadik/Maths/Cours/Test de suppression`, `…/Maths/DS/DS 2`, `DS2`,
`DS 2 (2)` (le même devoir, trois fois, le 10 oct.),
`communs/maths-mp/DS/Proposition de DS` (trois PDF, 23 oct.),
`communs/physique-mp/DL/Mec sup et spe` (25 oct.). Rien ne les montre ; une
refonte qui reconstruirait le Drive depuis la base les effacerait. *Proposition
de DS* était une vraie publication, supprimée par son auteur le 23 oct. : elle
a repris sa place le 3 nov. (`docs/misuse/2026-10-23-…`). **Règle de
la bascule : rien ne se supprime ; ce qu'aucune ligne n'explique se range à
part, et Sadik décide.**

**Ce que la bascule ne touche pas** : aucun fichier ne se déplace ni ne se
recopie pour retirer un partage — seul `shareWith` change. Les identifiants
de nœud, que la base garde, restent.

## 3. Ce que dit la documentation, et ce qu'on n'emploie pas

Sources : le source de Stalwart à l'étiquette `v0.16.24` (fait autorité sur
la version posée), sa documentation en ligne (à jour de 1.0 : à lire avec
cette réserve), son journal des versions, la documentation WOPI
d'OnlyOffice. Le brouillon JMAP FileNode n'a pas pu se lire (IETF, 403).

### 3.1 Stalwart v0.16.24

| capacité | état dans 0.16.24 | source |
| --- | --- | --- |
| partage d'un nœud, droits `mayRead`…`mayShare` | oui | `file/get.rs`, `tests/src/jmap/files/acl.rs` |
| ce qu'un partage montre | le nœud et ses enfants directs | `sharing/resources.rs` |
| dossiers au-dessus d'un partage | non montrés (`TODO draft-14 §5 case 2`) | `file/get.rs` |
| notifications de partage (`ShareNotification`) | oui, gardées 30 jours | doc *Sharing* |
| un groupe et ses fichiers | les membres voient les fichiers **du groupe** | doc *Sharing* — à éprouver sur 0.16.24 |
| liens symboliques (`target`) | **non** (`TODO`) | `file/set.rs` |
| rôle d'un dossier (`role`) | **non** (`TODO`) | `file/set.rs` |
| s'abonner / masquer un partage (`isSubscribed`) | **non** (toujours vrai) | `file/get.rs` |
| versions d'un fichier | **non** : aucune propriété | `file/get.rs` |
| verrous | **non** côté JMAP ; le socle les tient pour WOPI | `lib/wopi/verrous.ts` |
| `FileNode/changes` | **oui** | `changes/get.rs` |
| WebDAV, `/dav/file/<compte>` | oui ; Windows Explorer corrigé en **0.16.27** | doc *File storage*, journal |
| recherche dans le contenu (PDF, Office) | oui si `indexFiles` | doc *File storage* |

**Ce dont on se prive aujourd'hui** :
- **`FileNode/changes`** : la clé de la vitesse (plan, lot 2) ;
- **les fichiers d'un groupe** : un espace d'équipe (les professeurs de
  maths de MP) peut être le Drive d'un groupe Stalwart, que ses membres
  voient nativement, sans un partage par dossier — c'est ce que
  `communs/<matière>-<niveau>` imite à la main ;
- **les notifications de partage** : « Mme X vous a partagé… », que la
  cloche pourrait porter ;
- **WebDAV** : monter *Mes fichiers* dans l'Explorateur Windows ou le
  Finder, et ouvrir un `.docx` dans Word installé — l'habitude du staff.
  Correct sous Windows à partir de 0.16.27 ; l'identification se ferait par
  mot de passe d'application ;
- **la recherche dans le contenu** des fichiers.

### 3.2 Stalwart 1.0 (26 oct. 2026)

Une **migration**, non une mise à jour : nouvelle disposition de la base,
réglages renommés, outil de migration. Pour les fichiers : FileNode
**draft-18**, métadonnées d'objet (draft-jmap-metadata), cache revu pour
les gros comptes, extraction de texte, nettoyage après un partage retiré.
Bulwark amont s'y est rangé (branche `feat/stalwart-1.0`, intégrée) ; il y
traite des dossiers fantômes au-dessus d'un partage et des liens
symboliques (`d9ffe8a76`, `c34c0d417`). **À décider à part** : elle touche
le courrier et tout le socle ; mais une refonte des partages bâtie sur 0.16
devra être reprise pour 1.0.

### 3.3 La bureautique : OnlyOffice 9.4.0.1, édition communautaire, par WOPI

| capacité | état | ce qu'il faudrait |
| --- | --- | --- |
| ouvrir, éditer, enregistrer à sa place | oui (0.50) | — |
| **co-édition à plusieurs**, curseurs visibles | **oui** : verrous WOPI tenus par le socle (0.50, lot 2) ; OnlyOffice réunit les co-éditeurs par WOPISrc | rien, sinon l'épreuver à deux sur une publication partagée en écriture |
| limite | **20 connexions d'édition simultanées** (communautaire) | l'édition payante, si elle gêne |
| **historique des versions** | **non** : ni Stalwart ni le socle ne gardent l'ancien contenu | le socle garde l'ancien blob à chaque `PutFile` (compté au quota) et l'annonce par `FileVersionUrl` / `FileVersionPostMessage` |
| enregistrer sous / renommer depuis l'éditeur | non (`UserCanNotWriteRelative`, pas de `SupportsRename`) | `PutRelativeFile`, `RenameFile` |
| révision, commentaires seuls | non annoncé | `SupportsReviewing`, `UserCanReview` |
| partager depuis l'éditeur | non | `FileSharingPostMessage` → la fenêtre de partage de *Files* |
| fil d'Ariane vers le dossier | non | `BreadcrumbFolderName`, `BreadcrumbFolderUrl` |

Ce sont toutes des propriétés de `CheckFileInfo`
(`app/api/wopi/files/[fileId]/route.ts`) et des opérations du socle ; aucune
ne demande de changer OnlyOffice.

## 4. Ce que l'audit change au plan

1. **Le socle sert avant qu'on retire** : le lot 3 couvre les sept écrans
   et les huit routes du § 1 ; le retrait (lot 5) n'a lieu qu'une fois
   chacun épreuvé sans partage.
2. **Les partages d'écriture** (auteur, colleur, co-auteur, élève TIPE)
   sont une décision à part entière (§ 1.3) : question nouvelle.
3. **Témoignages et sujets de concours** vivent dans *Files* seul : la
   question 4 du plan se tranche avec cette contrainte — les garder comme
   une bibliothèque *Files* explicite, ou leur donner une source en base
   avant de retirer le partage.
4. **Rien ne se supprime** : les dix orphelins, et tout ce qu'aucune ligne
   n'explique, se rangent à part.
5. **Deux voies se découvrent** : les fichiers d'un groupe Stalwart pour
   les espaces d'équipe (question 3), et WebDAV pour le staff.
6. **Stalwart 1.0** se pose comme une question préalable.
