# Journal — 0.21, les fichiers chez leur auteur

## 25 sept. 2026 — l'ouverture

**Contradiction — 0.20 § 8.** Les pièces vivaient dans le compte de
ressource `lms`, choisi le 23 sept. pour la continuité et la lecture de
l'admin. La suppression d'une publication a montré le coût : quel sort pour
des fichiers qui n'appartiennent à personne ? Sadik adopte le modèle
Classroom/Drive.

**Question → réponse.** Les quatre pertes du modèle Drive, levées par Sadik :
1. continuité : un remplaçant a son propre espace ; un compte qui part perd
   la connexion, ses données restent (clause déjà tenue pour les élèves) ;
2. l'admin perd la lecture des contenus ; `superStaff` garde la sienne. Érigé
   en règle générale : FOUNDATIONS, décision 8 ;
3. le partage d'un fichier attaché à plusieurs publications est leur union :
   accepté ;
4. les fichiers d'un espace commun vivent dans le Files du groupe associé.

**Chemin écarté — demander le sort des fichiers à la suppression** (0.20,
commits `bd35e2b3`, `c2b4efa7`, jamais basculés). Réponse à un problème que
le modèle Drive n'a pas : les fichiers sont à l'auteur, la publication n'en
dispose pas.

**Chemin écarté — attacher depuis Files en copiant dans `lms`.** Garde le
compte `lms` et la question de la suppression ; écarté avec lui.

**Question → réponse.** `superStaff` garde son périmètre de 0.20 : ce qui est
publié, par `direction@`. L'admin perd le sien parce qu'il faussait les
règles ; selon Sadik, « voir sans être vu » aurait aussi gêné les
développements à venir.

**Question → réponse.** Le chemin de dépôt : `LMS/<année>/<Matière>/<Catégorie>/`
(`<année>` = `annee` du SIS, `2026-2027`). Le dossier de l'année porte toutes
les pièces des publications de l'année : un fichier attaché depuis Files,
même d'une année précédente, y est copié. La copie réutilise le `blobId`
(`FileNode/set` create), sans nouveau téléversement — à confirmer au lot 1.

## 25 sept. 2026 — lot 1, la mesure

Comptes `epreuve-l21*-*`, huit passages, détruits à chaque fin ; annuaire
recompté à 292 avant et après, aucun `epreuve`. Scripts dans le scratchpad de
session (`lot1_021*.py`), non versionnés.

**Conformes.** Fichier du Files personnel partagé seul : l'élève le lit et le
télécharge (200), ne voit ni voisins ni parents, ne renomme ni ne supprime.
Union et retrait (`{}`) des lecteurs : conformes. Files d'un compte de
groupe : un membre y dépose ; tout membre modifie le partage, à répétition.
Clé déléguée (`AppPassword` restreint) : pose et retire un partage, dans le
Files de l'auteur comme dans celui du groupe. Départ : `permissions` `Merge`
avec `disabledPermissions: {authenticate}` → session 403, clé 403 aussi ;
les partages de l'auteur servent toujours. Copie par `blobId` : dans le même
compte et vers le compte du groupe, sans téléversement ; le `blobId` rendu
diffère du dernier octet (même contenu, taille égale) ; la copie ne porte pas
le partage de l'original. Un élève ne réemploie pas le `blobId` d'un fichier
qu'il lit (`forbidden`).

**Contradiction — un partage à un groupe n'atteint pas le deuxième compte.**
Mesure 12 : trois professeurs partagent chacun un fichier à la promotion d'un
élève déjà connecté ; il lit le premier, pas les deux suivants (`forbidden`,
« You do not have access to account »). Un élève neuf de la promotion les lit
tous. Aucun rétablissement après 1 500 s (mesure 11). Le rétablissement vient
d'un **partage nominatif** fait à l'élève, sur n'importe quel nœud (12.4) :
il recalcule ses droits, et tous les comptes apparaissent. Lecture : le jeton
d'accès du membre n'est pas invalidé par un partage accordé à son groupe. Le
premier compte passe (7.2, 8.1, 12.1) ; au-delà, l'issue dépend de ce qui
rafraîchit le jeton — d'où des résultats variables selon l'enchaînement
(passage 1 contre passage sondé).
`stalwart-cli describe Cache` : taille seule (`accessTokens`, 2 Ko), aucune
durée ; `Action` n'offre qu'`InvalidateCaches`, pour tout le serveur.

**Conséquence.** Le modèle Drive donne à chaque élève autant de comptes
partagés que de professeurs et d'espaces : il bute sur ce défaut dès le
deuxième. Le compte `lms` de 0.20 l'évitait sans le savoir — un seul compte
partagé par élève, et les partages à l'intérieur se vérifient nœud par nœud.
Partager nommément chaque élève est exclu : les classes vont jusqu'à 32,
`maxShares` vaut 32.

**Relevé — 0.20 en ligne.** Même défaut possible pour un élève dont le jeton
porte déjà un autre compte partagé (compte de groupe de sa classe) au moment
du premier partage du compte `lms` à sa promotion. Non mesuré.

**Question → réponse.** Pas de signalement à Stalwart : règle de la maison.
Stockage : le « Drive du centre » (un compte, un dossier par professeur,
l'admin hors du compte) ; vérifier le risque sur ce qui est en ligne.

**Mesures 13 à 17 — ce qui fait entrer un compte dans les droits d'un élève.**
Reproduit à coup sûr (17) : l'élève a ouvert une session, reçoit un premier
compte par partage à son groupe (lu), puis un second (Files d'un professeur
**ou** compte de groupe `lms`) : `forbidden`. Réparations essayées sur cet
état : `description` réécrite par l'admin → rien (17.5, 17.8) ;
`memberGroupIds` réécrit, même valeur → l'élève lit aussitôt le second
compte et `lms` (17.7). Un partage nominatif répare aussi (12.4).
Non reproduit : partage préalable **nominatif** puis `lms` par groupe (13.1,
13.2) ; enchaînement sans session préalable (16.1). Le déclencheur exact reste
inconnu ; le remède, lui, est constant.
**Ancre mesurée (15).** Un nœud de `lms` partagé à `promo2` **avant** que
l'élève y entre : à son entrée (`memberGroupIds` réécrit), il atteint `lms` ;
toute publication posée ensuite dans `lms` se lit aussitôt, y compris après
retrait et remise de son partage. Dans un compte déjà acquis, le droit se
vérifie nœud par nœud (12.4, 15.2, 15.3).

**Chemin écarté — le Files personnel de l'auteur (modèle Drive strict).**
Chaque professeur y serait un compte de plus pour l'élève ; chaque premier
partage exigerait de réécrire les appartenances de la promotion au moment de
publier, droit (`sysAccountUpdate`) qu'un professeur n'a pas.

**Relevé — 0.20 en ligne.** Les élèves tiennent le calendrier de classe par
appartenance, la direction ceux des classes par partage nominatif : c'est la
configuration de 13.1 et 16.1, qui passe. Le cas fragile (partage de groupe
préalable) n'est pas exclu ; la réécriture des appartenances le répare.

**Mesures M — le compte de fichiers sans membre (§ 7).** Comptes
`epreuve-l21m…q-*`, détruits ; annuaire 292. Conformes : l'amorce par un
membre, puis sa sortie (`memberGroupIds: {}`) → `forbidden` sur le compte ;
la poussée, partagée `TOUT` sur `professeurs/`, crée le dossier de chaque
professeur avec `shareWith: {<lui>: TOUT}` seul, et n'y voit plus rien ;
un professeur ne voit, ne renomme ni ne supprime le dossier d'un autre ;
l'élève entré par l'ancre lit aussitôt ce qu'on lui partage ; la poussée
modifie l'ancre à répétition ; le groupe d'un espace écrit dans son dossier.

**Contradiction — créer un dossier partagé exige `mayShare` sur le parent**
(« You are not allowed to share this file node »). Un professeur ne crée donc
pas son propre dossier sous `professeurs/` ; la poussée le fait.

**Contradiction — le titulaire, encore.** Comme en 0.20 (24 sept.) : un
fichier partagé sans son auteur dans `shareWith` lui échappe (M.2 : premier
partage passé, les suivants refusés). Avec l'auteur `TOUT` dans chaque
partage : partager, élargir, vider, repartager passent, lui et sa clé.

**Contradiction — l'écriture à l'aveugle.** Quiconque atteint le compte par
un partage — professeur, **élève** — crée fichiers et dossiers dans **tout**
dossier, y compris `professeurs/<autre>/…` et ceux sans partage (M.4b) ;
seule la racine refuse (« Cannot create top-level folder in a shared
account »). L'intrus ne voit pas ce qu'il a créé ; le titulaire du dossier le
voit, le télécharge, le supprime (M.6). `FileNode` ne porte pas de créateur.
Il ne déplace ni ne modifie un fichier existant (`forbidden`). Vaut pour tout
compte partagé, quel que soit le modèle — donc pour `lms` en ligne. En ligne
aujourd'hui : les deux publications sont retirées, aucune n'est partagée en
lecture ; exposition non mesurée pour autant (jetons en cache).

**Question → réponse.** Parade retenue pour l'écriture à l'aveugle : la
contenir (quota ; le LMS n'affiche que ce qu'il a attaché). Le retrait d'une
publication par un tiers passe à `superStaff` ; l'admin, sorti du compte, ne
lit ni ne retire plus.

**Contradiction — retirer exige partager ET renommer.** Mesures R, S :
`{mayRead, mayShare}` à `direction` (groupe ou nommé) → `forbidden` (« You are
not allowed to modify this file node ») sur `shareWith` ; avec `mayRename` en
plus, ou tous droits, le membre modifie le partage. Ni suppression ni
élévation au-delà. La direction reçoit donc `{mayRead, mayShare, mayRename}`.
Quota (`describe StorageQuota`) : `maxDiskQuota` (octets), `maxFiles`,
`maxFolders`, posés sur le compte par `quotas`.

**Question → réponse.** Quota du compte `lms` : 40 Go. Bascule du lot 2
demandée aussitôt, avant le lot 3.

**Contradiction — la bascule emporte `HEAD`.** Les commits du dialogue de
suppression (`bd35e2b3`, `c2b4efa7`), dits « jamais basculés », y étaient
encore : leur code est annulé avant la bascule (`ac5db6eb`), sauf la
tolérance d'un fichier absent et le refus qui garde la ligne dans
`retirerPiece`.

**Relevé — bascule du lot 2.** `scripts/bascule.sh` sous `deploy` : santé
200. Puis `poser-les-groupes-lms.ts --appliquer` sous `admin@` (hors du
compte, il y crée par ses permissions serveur — 0.20, relevé des lots 5 à 9) :
10 portes (`entrees/<promotion>` ×9, `entrees/direction`), titulaire
`admin@` ; 230 appartenances réécrites sur 230. Relevé avant/après : 292
comptes, 671 appartenances, aucune perdue ni gagnée (scratchpad
`annuaire-avant-021-lot2.json`). `SIS_DATABASE_URL` pris d'`azcpge.env`,
hôte `sis-db` remplacé par son adresse sur le réseau `socle`. L'entrée
effective d'un élève réel n'est pas vérifiée : mesurée sur jetables (15).

**Relevé — `admin@` lit tout le compte `lms`**, membre ou non : c'est la
main serveur de l'exploitation, pas un rôle de l'application. La décision 8
vise les rôles ; cette main reste dans un fichier du coffre.

**Relevé — purge des publications de 0.20 (demande de Sadik).** Base : 3
publications (« eq diff », « Test », « Sans consequences », toutes retirées,
aucun avis envoyé), 3 pièces, 2 classes visées ; supprimées par cascade.
Compte `lms` (sous `admin@`) : 10 nœuds détruits — `communs/maths-mp/Cours`,
`communs/profs/Cours`, `professeurs/boujaida.sadik/Maths` et leur contenu.
Restent 77 nœuds (3 racines, 33 dossiers de professeurs, 31 espaces, 10
portes), aucun fichier ; `lms_dossiers` : 78 lignes (+ `compte`). Sauvegarde
préalable : lignes en JSON, relevé des nœuds, les trois fichiers (tailles
vérifiées), scratchpad `sauvegarde-purge-lms/`. Non touchés : `traces`
(ajout seul), les blobs de transit du compte de l'auteur (sans référence,
purgés par Stalwart — non vérifié).

**Contradiction — ce qu'on partage est invisible dans Files.** Recette de
Sadik, 25 sept. : rien de `lms` dans son Files. « Partagés avec moi » n'est
rendu que par la barre latérale des dossiers (`folder-tree-sidebar.tsx`),
qui n'existe qu'en réglage « barre latérale » ; le défaut est « dans la
liste » (`files-settings-dialog.tsx`). La section ne liste en outre que des
dossiers : un élève, qui reçoit des fichiers, n'y verrait rien.

**Contradiction — `/files/boujaida.sadik` en 404.** `PROXY_SKIP_PATTERN`
(`proxy.ts`) laissait passer sans langue tout chemin terminé par une
extension : un dossier `prenom.nom` s'ouvrait vide. Corrigé (`eba1fbd4`,
`lib/proxy-chemins.ts`), basculé ; `/files/boujaida.sadik` → 307 vers
`/fr/…`, `/sw.js` → 200.

**Question → réponse.** Sadik : un nom fautif se corrige là où le code le
crée, pas en pliant le système. La correction du proxy (`eba1fbd4`) est
annulée ; le dossier d'un professeur s'appelle `prenom_nom`
(`nomDuDossier`, `lib/lms/arborescence.ts`). Les 33 dossiers existants sont
renommés sous `admin@` (identifiants inchangés ; anciens noms au scratchpad,
`noms-dossiers-professeurs-avant.json`). Le proxy traite toujours comme un
fichier statique tout chemin terminé par `.xxx` : un dossier créé à la main
avec un point dans Files s'ouvrirait encore vide.

**Contradiction — un dossier partagé ne se parcourait dans aucun mode.**
Mesuré à l'écran réel (Playwright, comptes `epreuve-l4*`, détruits) : le
serveur rend tout le sous-arbre (`FileNode/get` `ids: null`, sous-dossiers
hérités compris) ; en « barre latérale », la liste écarte les dossiers
(`file-browser.tsx`) et l'entrée partagée de l'arbre ne se dépliait pas ; en
« dans la liste », la section n'existait pas. Un dossier dont le seul contenu
est un sous-dossier — `boujaida_sadik/Maths` — paraissait vide.
Remède (`41d48c35`, `eb5bd1e5`, `6346eda2`) : « Partagés avec moi » devient un
dossier virtuel (`PARTAGES`, adresse `/files/_partages/…`) ; les racines
partagées, fichiers seuls compris ; l'arbre les déplie. Douze vérifications à
l'écran, professeur en liste et en barre latérale sur poste, élève en liste
sur téléphone : toutes passent. Deux défauts trouvés en route : l'écran
« aucun fichier » masquait l'entrée d'une racine vide ; un clic dans l'arbre
empilait le dossier partagé sur le chemin courant.
