# 0.40 — Les audits avant la production

Sadik, 3 oct. 2026 (`draf.md`) : il est temps d'entrer en production, et
un audit global doit l'en préserver des surprises. **Le chantier dresse la
liste des problèmes, il ne les corrige pas** : chacun ira dans un chantier
à venir. Sadik en nomme trois aspects — la frontière entre le code et les
données du site, la sécurité et les droits, les performances et le
stockage — et laisse à l'agent le choix des autres.

Ouvre la dizaine des **audits** (`0.40`, `0.41`, …) : un audit qui se
reprend, ou un axe qui demande à lui seul un second passage, y prend sa
suite.

## 1. Ce que le chantier livre

Un **relevé** : `releve.md`, dans ce dossier, une table par axe. Chaque
ligne porte :

| champ | ce qu'il dit |
| --- | --- |
| repère | une lettre d'axe et un numéro — `D4` —, qui ne se redistribue jamais |
| constat | ce qui est, en une ou deux phrases, dans les mots du métier |
| preuve | comment on le sait : lu dans le code, mesuré, éprouvé avec un compte jetable |
| gravité | **bloquant**, **avant la rentrée**, ou **à suivre** (§ 4) |
| suite | le chantier qui le prendra, existant ou à ouvrir |

Ce qui a été contrôlé et trouvé sain s'y écrit aussi, en une ligne : un
point non noté est un point non vu, et il serait audité de nouveau.

À la fin, ce plan gagne une section d'état : le compte par axe et par
gravité, et l'ordre proposé des chantiers qui suivent.

## 2. Ce que le chantier ne fait pas

- **Il ne corrige rien** — sauf une faille de sécurité, déclarée et réglée
  aussitôt, de concert avec Sadik (§ 7, point 1).
- **La séparation entre développement et production** reste à 0.10.2. Une
  seule chose en est retenue ici, parce qu'elle conditionne le départ : la
  production vivra sur une autre machine et **sous un autre nom de
  domaine**. Tout ce qui empêcherait ce déménagement par la seule
  configuration est un constat de l'axe A.
- **Il ne casse rien pour prouver.** Une épreuve qui serait la panne —
  bannir le socle, remplir le disque, saturer la machine aux heures de
  cours — ne se fait pas ; le constat se fonde alors sur la lecture, et le
  dit (précédent : 0.15.1, B2).
- **L'atelier LaTeX** (Overleaf) n'est audité que par ce qui le relie au
  centre : sa connexion par le socle, ce qu'il expose, ce qu'il occupe.
  Son code n'est pas le nôtre.

## 3. Les axes

Dix axes. Les trois premiers sont ceux de Sadik ; les autres, ce qu'une mise
en production demande d'ordinaire et que rien n'a encore regardé d'un seul
tenant.

### A. Le code d'un côté, le site de l'autre

**Rien du centre ne vit dans le code** : ni nom de domaine, ni adresse, ni
nom de compte, ni marque. Le relevé du 3 oct. trouve `mpstar.ma` écrit en
dur dans une cinquantaine de fichiers — commentaires et tests pour
l'essentiel, mais aussi des scripts (`const DOMAINE = 'mpstar.ma'`), les
comptes de démonstration, l'adresse nominative d'un professeur, et des
valeurs de repli qui pointent sur `mail.mpstar.ma` quand la configuration
manque.

À relever :

- chaque donnée du site dans le code, les migrations et les scripts — et
  celles qui se rabattent en silence sur une valeur du centre ;
- l'**inventaire de la configuration** : ce que le code lit, d'où (fichier
  d'environnement, volume, base), et si chaque réglage se change **sans
  reconstruire l'image** — certains sont cuits à la construction ;
- ce que la base porte de propre au site et que les migrations y ont
  écrit ;
- l'épreuve qui tranche : **monter le socle sous un autre domaine** dans
  l'environnement d'essai, par la seule configuration, et noter ce qui
  résiste.

### B. L'identité : Better Auth, le socle fournisseur OIDC, Stalwart

- **Better Auth** : version et avis de sécurité ; cookies (portée,
  `Secure`, `SameSite`) ; contrôle d'origine ; limite de débit à la
  connexion, au TOTP, à la réinitialisation ; durée et usage unique des
  liens d'invitation et de réinitialisation ; récupération du TOTP ; ce
  qui se passe quand un compte est fermé alors qu'une session est ouverte.
- **Le socle fournisseur OIDC** : clients déclarés et leurs adresses de
  retour, durée des jetons, rotation des clés de signature, ce que porte
  le jeton.
- **Stalwart** : ce qu'il expose au monde (ports du courrier ouverts, HTTP
  derrière nginx seulement), l'admin de secours (où il vit, qui le lit,
  s'il est tracé), les mots de passe d'application, le relais ouvert, le
  bannissement, le dashboard fermé, la version et ses avis.
- **nginx et TLS** : protocoles, en-têtes de sécurité (CSP, HSTS, cadres),
  taille des requêtes, ce que chaque hôte sert.

### C. Les droits : chacun ce que son rôle lui donne, et ses seules données

Le socle a **près de 150 routes**. Pour chacune : qui peut l'appeler, et
ce qui vérifie que la donnée demandée est bien la sienne — ou celle d'une
classe, d'une cohorte qu'il anime.

- une **matrice rôle × route**, tirée du code ;
- l'**épreuve par comptes jetables** de chaque rôle (`eleve`, `tutor`,
  `staff`, `superStaff`, `admin`, et le colleur) : un élève qui demande la
  fiche, les notes, les absences, les remises d'un autre ; un professeur
  la classe d'un collègue ; un staff ce qui excède sa tâche ;
- *voir comme* : la lecture seule et le refus du courrier, tenus au
  serveur ;
- **le Drive du centre** : 0.21 a noté que quiconque y entre peut y
  déposer à l'aveugle ; ce qu'un élève peut y lire, y écrire, y effacer ;
- les droits que Stalwart tient seul (calendriers de groupe, listes,
  partages) et leur accord avec ceux du SIS.

### D. Les fausses manœuvres du personnel

Les droits peuvent être justes et la donnée partir quand même : par un
professeur qui publie à la mauvaise cohorte, un staff qui écrit à une liste
entière une pièce qui ne concernait qu'un élève, un import qui décale une
colonne.

À relever, **chaque geste qui élargit un public** — publier, partager,
écrire à un groupe ou une liste, importer, ouvrir une cohorte, rendre
visible une note — et pour chacun :

- l'écran dit-il **qui verra**, avant ;
- le geste se défait-il, et la donnée déjà vue l'est-elle encore ;
- une donnée privée (note, absence, sanction, appréciation, coordonnées)
  peut-elle y passer ;
- les listes et l'annuaire : qui voit les adresses et les coordonnées de
  qui.

### E. Les données personnelles

Ce qu'on tient sur des **élèves mineurs pour une part**, où, et pour
combien de temps : la base, Stalwart, les journaux, les sauvegardes, les
réglages, la télémétrie héritée de Bulwark.

- **ce qui sort de la machine** : chaque appel vers un tiers (traduction,
  catalogue de greffons, vérification de version, polices, relais de
  notifications, télémétrie) — et ce qu'il emporte ;
- ce que les journaux gardent (adresses, contenus) et combien de temps ;
- le départ d'un élève : ce qui reste, ce qui devrait s'effacer, et quand ;
- la loi 09-08 et la CNDP : le relevé dit ce qui est tenu ; les formalités
  sont de Sadik.

### F. Le stockage et ses quotas

**Toute entrée de données venue de dehors a un plafond.** Cible de Sadik :
**250 Mo par élève, 1 Go par professeur**, réglables à chaud — sans
reconstruire l'image —, pas nécessairement depuis l'application.

Le fait qui commande l'axe : **les pièces du LMS vivent toutes dans un seul
compte, le Drive du centre** (0.21). Un quota de Stalwart par compte ne
borne donc pas une personne, et ce compte n'en porte aujourd'hui aucun
(0.10.1, journal : `maxDiskQuota` absent ; 0.21 en prévoyait 40 Go).

À relever, pour chaque porte d'entrée — pièces du LMS, scans, remises
d'élèves, pièces jointes et boîte du courrier, Files personnel, images,
imports, textes longs (commentaires, cahier de textes), projets de
l'atelier — :

- la limite par envoi, s'il y en a une, et où elle se tient (nginx, le
  socle, Stalwart) ;
- ce qui compterait contre le quota d'une personne, et si on sait le
  mesurer ;
- les quotas déjà posés dans Stalwart, compte par compte ;
- ce que la machine peut porter : 193 Go de disque partagés entre
  Stalwart, la base, l'atelier, les images et l'environnement d'essai.

### G. Les performances

La machine : 6 cœurs, 11 Go de mémoire, et tout dessus — Stalwart,
PostgreSQL, le socle, l'atelier (avec Mongo et Redis), l'environnement
d'essai.

- **repérer les fonctions coûteuses**, puis les **mesurer** : la
  composition des PDF (`typst`), les scans, le parcours des dossiers du
  LMS, le colloscope, la poussée de l'emploi du temps vers Stalwart, la
  copie nocturne des rôles, les rappels toutes les cinq minutes ;
- la base : requêtes lentes, index manquants, connexions ;
- le poids des pages et leur temps sur un téléphone, en 4G ;
- **le pic** : une classe entière qui remet un devoir à la même minute, la
  rentrée qui inscrit tout le monde — mesuré sur l'environnement d'essai,
  jamais contre la production aux heures de cours.

### H. Sauvegardes et reprise

- la base : `sauvegarder-sis.sh` n'est appelé **qu'aux migrations** — pas
  de sauvegarde nocturne au relevé du 3 oct. ;
- **Stalwart** — le courrier, les calendriers, le Drive du centre : est-il
  sauvegardé, et où ;
- **une copie hors de la machine** : la forge garde le code, pas les
  données ;
- **la restauration éprouvée**, sur l'environnement d'essai : une
  sauvegarde qu'on n'a jamais restaurée n'en est pas une ;
- ce que devient le centre quand un service tombe : Stalwart arrêté, la
  base arrêtée, le disque plein.

### I. L'exploitation

- la surveillance : ce qui alerte (ntfy, sentinelles), ce qui n'alerte
  pas — le socle qui ne répond plus, un certificat qui échoue, un rappel
  qui ne part pas ;
- les tâches planifiées, dans la crontab de qui, et leurs journaux, posés
  dans `/tmp` : rotation, perte au redémarrage ;
- la délivrabilité du courrier : SPF, DKIM, DMARC, nom inverse, listes
  noires ;
- les dépendances : avis de sécurité du `package-lock`, des images
  (`node`, `postgres`, `redis`, `mongo`, Overleaf), versions épinglées ou
  non (`alpine:latest`) ;
- le conteneur : utilisateur non privilégié, ce qui est inscriptible ;
- les secrets : droits sur `/opt/secrets`, ce qui fuit dans les journaux ;
- la licence AGPL : un service rendu sur le réseau doit offrir sa source à
  qui s'en sert ;
- **les restes des anciens projets** `/opt/mpstar` et `/opt/cpge`, partis
  du disque : tâches planifiées, comptes système, scripts, chemins écrits
  dans le code et les scripts — aucun ne doit survivre (§ 7, point 4).

### J. La surface héritée de Bulwark

Le fork a gardé des routes dont le centre ne se sert pas, et qui restent
ouvertes : le faux serveur JMAP de démonstration (`dev-jmap`), l'assistant
d'installation, le catalogue et l'envoi de greffons et de thèmes, WOPI,
WebDAV, la traduction, la lecture d'agendas distants par URL (`fetch-ical`
— une porte vers le réseau interne si l'adresse n'est pas bornée). Pour
chacune : sert-elle, à qui répond-elle en production, que permet-elle.

## 4. La gravité

| | ce qu'elle veut dire |
| --- | --- |
| **bloquant** | pas de production tant qu'il demeure : une donnée privée lisible d'un autre, une faille exploitable, une perte de données possible sans retour |
| **avant la rentrée** | la production tient, mais pas une année : un quota absent, une sauvegarde non éprouvée, une fausse manœuvre sans retour |
| **à suivre** | un défaut réel, sans risque immédiat |

## 5. La méthode

- **Lire d'abord, éprouver ensuite** : la doc de la version posée, le code,
  puis l'épreuve qui confirme.
- **Les épreuves en ligne passent par des comptes jetables**, un par rôle :
  créés, éprouvés, détruits, puis recomptés. Elles lisent ; elles
  n'écrivent que dans ce que ces comptes possèdent.
- **Les mesures lourdes vont sur l'environnement d'essai** (`socle-essai`,
  `stalwart-essai`), et en tmux détaché.
- Un outil extérieur qui reçoit nos adresses — test TLS, test de
  délivrabilité — publie quelque chose de nous : seuls ceux du § 7 servent.
- Le journal porte, comme ailleurs, les Contradictions et les chemins
  écartés ; le relevé, les constats.

## 6. Les lots

Un lot par axe, dans l'ordre du risque ; chaque lot se clôt par sa table du
relevé et un commit.

| lot | ce qui se montre |
| --- | --- |
| 0 — le plan | ce document |
| 1 — l'inventaire | la liste des routes, des portes d'entrée de données, des réglages lus par le code et des appels vers dehors : la matière des lots qui suivent |
| 2 — les droits | axe C, matrice et épreuves |
| 3 — l'identité | axe B |
| 4 — la surface héritée | axe J |
| 5 — sauvegardes et reprise | axe H, restauration éprouvée sur l'essai |
| 6 — le stockage | axe F |
| 7 — le code et le site | axe A, le socle monté sous un autre domaine |
| 8 — les fausses manœuvres | axe D |
| 9 — les données personnelles | axe E |
| 10 — les performances | axe G, mesures sur l'essai |
| 11 — l'exploitation | axe I |
| 12 — la synthèse | la section d'état : comptes, gravités, chantiers proposés dans l'ordre |

## 7. Tranché (Sadik, 3 oct.)

1. **Une faille de sécurité se déclare et se règle aussitôt**, de concert
   avec Sadik : elle sort du relevé pour un correctif immédiat, et le
   relevé garde sa ligne avec le correctif en regard.
2. **Le quota compte tout ce qui entre par les voies de l'application,
   hors courrier — Files compris** : pièces du LMS, remises, scans, Files
   personnel, images, imports. Le courrier relève de Stalwart et de son
   quota de boîte. *Reste à dire* : la cible des staff et des colleurs,
   qui ne sont ni élèves ni professeurs.
3. **Les outils extérieurs sont au choix de l'agent.** Retenus : SSL Labs,
   résultats non publiés ; les listes noires, interrogées par le DNS depuis
   la machine ; SPF, DKIM et DMARC, lus dans le DNS et dans l'en-tête d'un
   message envoyé à une adresse d'essai de mail-tester. Rien d'autre ne
   reçoit nos adresses.
4. **`/opt/mpstar` et `/opt/cpge` ont quitté le disque, et aucune trace
   d'eux ne doit vivre, ni dans le projet ni sur la machine.** Leur
   recensement entre dans l'axe I (*les restes des anciens projets*) ;
   l'environnement d'essai reste dans le champ, en ce qu'il occupe la
   machine et l'expose.

## 8. État au 3 oct. 2026 — la synthèse

Les onze lots ont eu lieu ; le relevé (`releve.md`) porte chaque constat,
sa preuve et sa suite, et ce qui a été trouvé sain. En chemin, ce qui
était une faille ou une demande de Sadik a été réglé aussitôt, de concert :
`mail.mpstar.ma` fermé au public, la sentinelle qui répare de nouveau,
la carte des secrets sortie du dépôt et de son historique.

### Le compte

| axe | bloquant | rentrée | à suivre | réglé |
| --- | --- | --- | --- | --- |
| A — le code et le site | 1 ¹ | 2 | 3 | 1 |
| B — l'identité | 1 | 1 | 1 | 3 |
| C — les droits | — | 2 | 2 | — |
| D — les fausses manœuvres | — | 1 | 2 | — |
| E — les données personnelles | — | 4 | — | — |
| F — le stockage | 2 | 2 | 1 | — |
| G — les performances | — | — | 4 | — |
| H — les sauvegardes | 3 | 1 | 2 | — |
| I — l'exploitation | — | 3 | 3 | 1 |
| J — la surface héritée | — | 2 | 1 | — |

¹ A1 — le nom et la ville du centre dans chaque document imprimé — ne
bloque que pour un autre centre ; pour celui-ci, il attend la rentrée.

### Ce qui bloque la production

1. **H1, H2, H3 — rien n'est sauvegardé chaque nuit, et rien ne quitte la
   machine.** La base se restaure (éprouvé) ; Stalwart, qui porte le
   courrier et toutes les pièces du LMS, n'a qu'une archive faite à la main.
2. **F1, F2 — aucun quota** : un compte, un élève compris, peut remplir le
   disque et arrêter la plateforme. Le quota par personne voulu par Sadik
   se compte au socle ; un plafond large par compte, dans Stalwart, borne
   l'accident en attendant (F4).
3. **B1 — le tableau de bord de Bulwark s'ouvre encore par un mot de passe
   partagé**, sans facteur second ; seul `sisadmin` doit l'ouvrir.

### Tranché (Sadik, 3 oct.)

| | la réponse |
| --- | --- |
| C3 | La direction ne voit que ce qui est publié aux élèves : jamais les groupes de professeurs. |
| B4 | Le TOTP est obligatoire pour `admin`, `superStaff`, `staff`. |
| D3 | Une note de DS se lit après un geste ; une note corrigée ensuite ne change pas sans explication donnée à l'élève. |
| E3 | Les données se gardent autant que nécessaire ; pas urgent ; au besoin, une opération manuelle de la direction. |
| I6 | La licence de Bulwark reste ; le dépôt reste privé pour l'instant. |
| F | Le staff n'a pas de quota ; un colleur, comme un professeur : 1 Go. |
| I5 | L'adresse du SPF est à Sadik : le SPF est juste. |

### L'ordre proposé des chantiers

| | chantier | constats |
| --- | --- | --- |
| 1 | **Les sauvegardes** — la base et Stalwart chaque nuit, une copie hors de la machine, la restauration éprouvée sur l'essai | H1-H4 |
| 2 | **Les quotas** — le plafond par compte dans Stalwart d'abord, puis le compte par personne au relais JMAP, réglable sans reconstruire | F1-F5 |
| 3 | **L'identité, suite** — le tableau de bord de Bulwark au seul `sisadmin` ; le TOTP obligatoire pour `admin`, `superStaff`, `staff` ; HSTS sur `az.mpstar.ma` ; l'envoi de greffons fermé | B1, B3-B5, J3 |
| 4 | **Les droits de `sisadmin` et de la direction** — ce que voit la direction, ce que voit `sisadmin` ; les adresses de groupe dans les droits d'une publication | C1, C1 bis, C3, D1, D2 |
| 5 | **Les données personnelles** — une politique de confidentialité, la durée de conservation, la rotation des journaux, ce qui part chez DuckDuckGo et MyMemory | E1-E5, J1 |
| 6 | **L'exploitation** — la montée des dépendances, les images épinglées, les tâches hors de la crontab d'un utilisateur, DMARC | I2-I5, I7 |
| 7 | **Les notes après un geste** — la note de DS publiée par la scolarité, la correction expliquée à l'élève | D3 |
| 8 | **Le code et le site** — le centre hors du paquet Typst et des scripts ; avec la séparation dev/prod (0.10.2), l'épreuve sous un autre domaine et la mesure du pic | A1-A6, G3 |

Les numéros se posent à l'ouverture de chaque chantier (`prd/README.md`).

### Où en est l'ordre (4 oct.)

| | chantier | état |
| --- | --- | --- |
| 1 | Les sauvegardes (0.10.3) | **clos** : chaque nuit, et la restauration éprouvée chaque mois. **H2 — la copie hors de la machine — passe à la migration (0.10.2, § 8)** : elle se décide avec la nouvelle infrastructure, pas sur ce VPS (Sadik, 4 oct.). |
| 2 | Les quotas (0.10.4) | **clos** |
| 3 | L'identité, suite (0.15.2) | **clos** : B1, B3 (socle), B4 revu, B5, J3. Le seuil de Stalwart reste à cent échecs par jour (journal 0.15.2). |
| 4 | Les droits de `sisadmin` et de la direction (0.02.7) | **clos** |
| 5 | Les données personnelles (0.17) | **clos** — la durée de conservation n'engage personne pour l'instant (Sadik, 4 oct.) |
| 6 | L'exploitation (0.10.5) | **clos** : les tâches sous systemd, les images épinglées, la montée, DMARC en `quarantine` |
| 7 | La note rendue (0.04.4) | **clos** : l'élève lit sa note après « Rendre » ; une note rendue ne change qu'avec un motif, qu'il lit et reçoit |
| 8 | Le code et le site | **différé** (Sadik, 7 oct.) : l'axe A se relève de nouveau une fois les implémentations en cours stabilisées |

**Ce qui bloquait la production** : B1, F1-F2, H1, H3 sont réglés ; **H2
attend la migration** — c'est le risque accepté jusque-là, et la raison
d'être de 0.40 : préparer la production sur sa nouvelle machine. Aucun
chantier de cette liste ne se ferme plus sur une condition qui ne se
réalise qu'après la migration.
Les points *à suivre* (G, J2, A4-A6…) attendent un chantier qui passe par
là, plutôt qu'un chantier à eux.
