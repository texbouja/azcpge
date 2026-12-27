# Journal — 0.99 La correction confiée

## 22 déc. 2026

**Question → réponse (Sadik).** Le traitement : sur le VPS, par Claude Code
sans interface, une instance par copie. L'élève : son nom figure sur la
copie, et le scan porte le nom de l'élève. L'annotation : d'après un exemple
que Sadik a fait traiter par Claude sur sa machine, à fournir. La livraison :
copie et note par le DS, la note proposée par Claude et validée par le
correcteur.

**Chemin écarté — l'extension Chrome.** Sadik penchait pour le VPS : une
tâche en tmux se reprend et se surveille, une session de navigateur non.

**Question (en attente).** L'énoncé, le corrigé et le barème du DS de maths
du 21 déc. (MP et MPSI) ; l'exemple de correction ; la police Fontin et sa
licence.

**Réponse (Sadik) — l'exemple.** Une copie de MP corrigée par Claude sur sa
machine : la fiche en tête, puis chaque page du scan avec sa marge de
correction (plan § 3). Le PDF est un document d'élève : il ne s'archive ni
au dépôt ni au journal, seule sa forme y est décrite.

**Question (en attente).** La source Typst de l'exemple ; l'énoncé, le
corrigé et le barème du DS du 21 déc. (MP et MPSI) ; Fontin et sa licence.

**Réponse (Sadik) — les polices et le guide.** Fontin et Euler Math dans
`~/fonts` ; le guide, le gabarit, le script et deux copies traitées dans
`~/outils_correction`. Les deux copies traitées sont des documents d'élèves :
elles restent où Sadik les a posées.

**Contradiction — Fontin-BookSC.** Le dossier Fontin porte aussi
`Fontin-BookSC.otf`, que Typst voit sous le même nom, la même graisse et le
même style que `Fontin-Book` : à la première compilation sur le VPS, tout le
texte est sorti en petites capitales. Le guide n'en dit rien (la machine de
bureau ne l'avait sans doute pas). Les polices de la correction ont donc leur
propre dossier, sans elle.

**Chemin écarté — Typst dans Docker** (guide, § 5 d'origine). Typst 0.15.1
est déjà sur l'hôte, la même version que sur la machine de bureau : rien à
monter, ni dossier, ni polices.

**Réponse (Sadik) — le sujet.** Publié dans l'espace commun des professeurs
de maths MP (« DS 6 ») ; une copie du dossier dans `~/DS6`. Sadik préfère que
la procédure lise la publication d'elle-même : c'est `sujet.ts`. Le document
et le PDF qu'elle recopie sont identiques à ceux de `~/DS6`.

**Contradiction — le barème.** Le guide le relève dans les `\sc{…}` du
`.tex` ; la publication n'a pas le `.tex` mais le Markdown, où le barème est
dans le titre de chaque solution, détail compris. C'est lui qu'on lit : même
total (80).

**Contradiction — le dossier du document.** Le document lié vit dans un
dossier de Contenu qui porte d'autres sujets (ccs2025psi1, xens2017pc…) :
recopier tout le dossier les emportait. Seuls les fichiers que le document
appelle sont recopiés.

**Question (en attente).** Le DS 6 vise MP*, MP1 et MP2. Les MPSI ont-ils
composé un DS de maths le même jour, à corriger de la même façon, et où est
leur publication ?

**Réponse (Sadik) — les correcteurs.** Les trois professeurs de maths des
MP : TAIBI (MP\*), HRITINE (MP1), BOUJAIDA (MP2). **Un professeur ne reçoit
pas les copies de ses élèves : elles sont mélangées.** Le nom lu sur une
copie se cherche donc parmi les 88 élèves des trois classes, et la note
porte comme correcteur le professeur du paquet, quelle que soit la classe
de l'élève — la règle 26 le permet déjà.

**Chemin écarté — un dossier du Drive du centre partagé à chaque
correcteur.** Ce qui est à l'enseignant vit dans son compte depuis 0.42
(lot 10.4), et les lettres de recommandation s'y écrivent déjà à son nom :
le dossier `Corrections/<devoir>/` y est posé de même, sans partage.

**Essai — la copie d'El Azhari** (déposée sous `EL AZHARI Ilyas.pdf`, copie
déjà corrigée par Claude sur la machine de Sadik : 39/80). Une instance
`claude -p` : 3 min 13 s, 44 tours, l'équivalent de 1,79 $ d'API. Élève
reconnu sans doute possible, tous les contrôles passés, **37/80**. Mêmes
points sur 17 questions sur 26 ; sur les 9 autres, un demi-point ou un
point d'écart, dans les deux sens (E1 +0,5, E3 −0,5, P6 −0,5, P8 −0,5,
P13 +0,5, P14 +0,5, P18 −0,5, P21 −1, P23 −0,5). Deux points signalés à
vérifier (un passage raturé en P8, une lecture en P3). Commentaires plus
brefs que dans l'exemple, moins de ✓ et de ✗ posés sur la copie.

**Chemin écarté — `claude --bare`.** Le mode minimal ne lit que
`ANTHROPIC_API_KEY` : l'abonnement (OAuth) n'y passe pas. L'instance tourne
donc en mode ordinaire, mais dans un dossier à elle, hors du dépôt, avec les
seuls outils de la correction et aucun serveur MCP.

## 22 déc. 2026 — la tâche

**Contradiction — un nom de scan n'est pas toujours « NOM Prénom ».** Les
deux scans déposés par Sadik s'appellent `elazhari_illyas_ds6.pdf` et
`telhawi_ds6.pdf`. La tâche ne s'appuie pas sur le nom du fichier : la
copie corrigée en garde le nom (`…_corrige.pdf`), et l'élève est lu sur la
copie, puis cherché parmi les élèves du devoir.

**Contradiction — l'identifiant d'un blob change au dépôt.** Stalwart
renvoie à l'envoi un identifiant (`e…`) et range le fichier sous un autre
(`c…`, même suite). Un scan se reconnaît donc par le blob que porte son
nœud, jamais par celui de l'envoi.

## 22 déc. 2026 — vérifier et livrer

**Contradiction — l'enseignant n'a pas la plume des notes (règle 1).**
Seuls `staff`, `superStaff` et `admin` saisissent (`notes › saisir`) ; le
plan arbitré veut que le correcteur livre en son nom. La livraison est donc
une saisie à part, bornée : les copies de son paquet seulement, avant le
rendu, et jamais par-dessus une note déjà posée — la scolarité garde la
main sur tout le reste (barème, fourchette, rendu, rectifications).

**Chemin écarté — la copie montrée sur la fiche à tous ceux qui la
lisent.** Le lien de la copie n'apparaît que dans la vue de l'élève (les
seuls rendus) : un professeur qui ouvre la fiche d'un élève dont il n'a pas
corrigé la copie se verrait refuser le PDF.

## 23 déc. 2026 — le relevé dans la publication

**Question — qui livre les notes validées : le correcteur, par une saisie
bornée, ou la scolarité ?** (posée le 22 déc.) Réponse de Sadik, 23 déc. :
ni l'un ni l'autre par la plateforme. Les professeurs gardent la main de
bout en bout : le relevé se tient dans la publication du devoir, en
Espaces communs, chacun y reporte ses rectifications, puis remet à
l'administration un relevé exporté (xlsx, sans le détail) et les copies où
il a reporté les notes à la main.

**Chemin écarté — l'écran *Corrections* du SIS et la livraison dans
`notes` (lot 4).** Livré le 22 déc., retiré le 23 avant tout usage : il
faisait de la plateforme l'auteur de la note, quand les professeurs
veulent arrêter eux-mêmes ce qu'ils remettent. La contradiction avec la
règle 1 (l'enseignant n'a pas la plume des notes) disparaît avec lui.

**Chemin écarté — lire le PDF corrigé par un jeton au nom du correcteur.**
Seul le correcteur ouvre désormais ses copies : sa propre session lit ses
Files, sans jeton tiré à son nom.

## 23 déc. 2026 — le dépôt dans la publication

**Contradiction — un blob envoyé au nom d'une personne ne se range pas
dans `lms`.** Le transfert des deux copies du DS 6, envoyé avec le jeton de
leur correcteur, a buté sur « You do not have access to blobId » : le blob
part dans le compte de la personne, et `lms` ne peut pas le référencer.
C'était déjà mesuré le 6 nov. (`conversion-bureautique.ts`). Tout ce qui
s'écrit dans `Copies` passe donc par le compte des tâches.

**Chemin écarté — un dossier `Corrections/<devoir>/` dans les Files de
chaque correcteur (lot 1).** Il obligeait chaque professeur à déposer hors
de la publication, et la tâche à ouvrir les Files de chacun par un jeton à
son nom. Le dossier `Copies` de la publication, commun, le remplace ; ceux
du DS 6 restent chez les correcteurs, sans usage.

**Chemin écarté — un nom de scan déjà pris qui remplace l'ancien.** Les
applications de scan nomment leurs fichiers pareil (`Scan.pdf`) : un second
dépôt aurait écrasé une autre copie. Un nom pris reçoit un numéro ; un scan
à refaire se retire, puis se redépose.

## 23 déc. 2026 — le budget des copies

**Contradiction — le dossier `Copies` ne comptait dans aucun quota.**
Le plan du budget partait de copies qui épuiseraient le quota de leur
correcteur ; `lib/sis/quota.ts` ne mesure, d'une publication d'espace,
que ses pièces. Les copies échappaient à toute limite : d'où le budget
du centre, plutôt qu'un quota relevé.

**Chemin écarté — alléger aussi le PDF corrigé par Ghostscript.** Essayé
sur la copie corrigée du DS 6 : 7,52 → 7,47 Mo, avec des avertissements
ICC. `corriger.sh` rend déjà les pages à 150 ppi en JPEG qualité 75 —
ce que Ghostscript referait. Le seul levier restant serait le gris ou une
qualité JPEG plus basse : une décision sur la lisibilité, pas un
réglage.

**Chemin écarté — supprimer les lignes avec les copies.** Le relevé
perdait alors ses notes et le professeur sa trace ; les lignes restent,
marquées, et seuls les fichiers partent.

## 23 déc. 2026 — la correction sans pose à la main

**Question — comment activer depuis le navigateur ce qu'il faut à une
correction ?** Réponse de Sadik : par la catégorie, à la création de la
publication — un DS d'espace commun reçoit tout.

**Chemin écarté — lire l'environnement du socle par `.` depuis un
script.** Le fichier est écrit pour Docker : une valeur y porte des espaces
sans guillemets, et `sh` s'y arrête — l'ancien environnement de la session
le cachait en jetant ses erreurs. `lancer.sh` le lit ligne à ligne, comme
Docker.

**Chemin écarté — figer l'adresse des conteneurs dans l'environnement de
la correction.** Elle change avec un conteneur recréé ; `lancer.sh` la
relit à chaque lancement (`docker inspect`, sous `deploy`), comme les
scripts de Stalwart.

**Chemin écarté — une minuterie qui corrige d'elle-même tout DS dont un
scan attend.** Écrite et éprouvée (une publication jetable, arrêtée sur
« aucun barème »), jamais activée : Sadik préfère un avis du centre à
chaque DS ajouté, et lancer la correction à sa demande (23 déc.). Elle
aurait envoyé chez Anthropic les copies de toute matière, sans décision
par devoir.

**Question — à qui l'avis d'un DS ajouté ?** Sadik : à lui. Le socle se déploie ailleurs : l'adresse est un
paramètre du centre (`avis_des_devoirs`), jamais dans le code.

## 23 déc. 2026 — la limite d'envois de Stalwart

**Contradiction — les envois d'un compte sont bornés à 50 Mo par heure.**
Le parcours suppose que les scans passent librement ; Stalwart borne
pourtant le total des envois d'un compte sur l'heure (`Jmap.uploadQuota`,
50 Mo ; `uploadTtl`, 1 h), et répond 429 au-delà. Le 22 déc., HRITINE a
déposé trois scans dans ses Files (37 Mo), puis le quatrième et tous ceux
qui suivaient ont été refusés — même après un changement de réseau, la
limite suivant le compte. Dans la publication, tous les dépôts et les
copies corrigées passent par le compte des tâches : une dizaine de copies
par heure, pour tout le centre, aurait suffi.

**Question — relever la limite ?** Sadik : oui, à 2 Go par heure ; la
taille d'un fichier reste à 50 Mo, celle de l'import. Posé par le CLI
(`update Jmap`, puis l'action `ReloadSettings`). Un refus de Stalwart se
dit désormais à l'import : « trop d'envois en une heure ».

## 24 déc. 2026 — les originaux gardés

**Chemin écarté — supprimer le scan d'une copie acceptée** (lot 7, « un
fichier par copie »). Une règle de correction posée après coup (ce que
l'élève a barré, couvert d'une croix, passé au blanco ou mis entre
grandes parenthèses s'ignore) a dû s'appliquer à quatre copies déjà
rangées : sans leur scan, il a fallu le rebâtir des pages de la copie
corrigée. Sadik : les originaux se gardent, hors de vue, jusqu'à la
clôture de la correction.

**Contradiction — un nœud déplacé garde le partage de son ancien
dossier.** Le rangement supposait qu'un nœud prend le partage de son
dossier, comme dans un système de fichiers. Stalwart (v0.16.24) recopie
pourtant le partage du parent sur le nœud **à sa création**, et un
déplacement n'y touche pas : un jetable déposé dans `Copies` puis rangé
dans `Originaux` restait partagé avec l'auteur et le groupe de l'espace.
Le rangement lui pose donc le partage de son nouveau dossier, et le
vérifie.

## 25 déc. 2026 — le scan remplacé, l'ordre du livret

**Question — d'où se lit l'ordre des pages ?** Une copie complétée de deux
pages oubliées est revenue avec ces pages, et des pages rescannées, à la
fin du PDF ; la correction disait aussi « la numérotation de l'élève »
pour des numéros qu'elle croyait écrits par lui. Sadik : l'ordre se lit
sur les **numéros imprimés tout en bas** des pages du livret, jamais sur
les questions, qu'un élève saute et reprend plus loin.

**Question — et au-delà des 30 pages du livret ?** Sadik : l'élève reçoit
un second livret entier ; ses pages reprennent à 2 ou 3 (1 est sa page de
garde), et viennent après celles du premier. Une copie du DS 6 en porte
un : la correction y avait signalé une page peut-être absente.

**Chemin écarté — un second scan du même élève remplace d'office la
copie.** La tâche aurait pu tenir un nouveau dépôt, reconnu pour un élève
déjà corrigé, pour la nouvelle version de sa copie. Une identification
fautive aurait alors écrasé, sans un mot, la copie d'un autre élève. Le
remplacement se demande donc sur la copie elle-même (`remplace`), et la
tâche refuse un élève reconnu qui ne serait pas le sien.


## 26 déc. 2026 — le DS4 de MPSI, le moteur dans le socle

**Contradiction — une fiche de deux pages.** Le dernier contrôle de
`copie.sh` cherchait la note globale sur la première page de la copie
corrigée. Le DS4 de MPSI compte 48 questions : sa fiche en tient deux, la
note tombe sur la seconde, et sous `pipefail` le grep vide arrêtait le
script sans écrire d'état. Cinq copies, corrigées et contrôlées, sont
restées « sans état ». Le contrôle lit désormais toute la copie, une note
introuvable est un refus dit, et une copie prête mais pas posée se pose au
passage suivant sans être refaite.

**Question — la licence de Fontin.** Sadik : téléchargée il y a des années,
en version gratuite, chez son éditeur ; son statut actuel, il ne le sait
plus. La licence que diffuse Font Squirrel (exljbris) permet l'usage, même
commercial, et l'incorporation dans un document ; elle interdit de la
redistribuer ou de la rendre accessible. Elle reste donc hors du dépôt,
chaque installation la pose elle-même.

**Chemin écarté — une archive du moteur pour l'autre centre.** Plus rapide,
sans toucher au socle ; mais chaque correctif aurait été à recopier des
deux côtés, à la main, et le moteur ne tient rien d'az qu'on ne puisse
mettre en configuration. Sadik a choisi le socle.

**Contradiction — 50 Mo ne tiennent pas deux livrets.** Le lot 6 avait
borné un dépôt à une requête de 50 Mo, la borne de nginx et de Stalwart.
Un livret scanné par un correcteur pèse jusqu'à 35 Mo tel que reçu : deux
livrets la dépassent, et la fenêtre d'import refuse le fichier sans rien
envoyer — aucune trace côté serveur. Le scan reçu n'est pas celui qu'on
garde (moins de 10 Mo, allégé) : seule la borne de l'envoi monte.

## 27 déc. 2026 — le relevé commun (lot 13)

- **Question** (à Sadik) : chaque professeur voyant désormais toutes les
  copies du devoir, qui rectifie une copie question par question ?
  **Réponse** : son correcteur seul ; les autres l'ouvrent en lecture.
- **Question** (à Sadik) : la fourchette d'harmonisation est-elle un
  réglage de l'écran, ou celle du devoir ?
  **Réponse** : celle du devoir, enregistrée, commune à ses correcteurs —
  l'export pourra la reprendre.
- **Contradiction** (lot 15) : le lot 13 réservait la rectification au
  correcteur de la copie ; les copies se rendent classe par classe, et
  le professeur de la classe règle la réclamation. Sadik, 27 déc. : tout
  professeur du devoir change toute note, en l'enregistrant, sous un
  journal tenu par le serveur.
- **Contradiction** (lot 15) : le relevé du lot 14 taisait la note brute ;
  l'administration le vérifie contre les copies. Sadik, 27 déc. : la note
  brute y revient, et la note sur 20 y est une formule. Une formule qui
  lirait l'étendue des seules lignes livrées fausserait un relevé filtré :
  l'étendue du devoir entier s'écrit en tête, en paramètre.
- **Chemin écarté** (lot 16) : remplacer d'office la copie au relevé par
  le scan redéposé. Sadik, 27 déc. : un redépôt peut être une erreur aussi
  bien qu'un complément ; le correcteur choisit, la tâche ne fait que
  signaler.
