# 0.10.4 — Journal

## 3 oct. 2026 — l'ouverture

**Numérotation.** Deuxième chantier de l'ordre tiré de l'audit 0.40 ; la
garde du stockage prolongée jusqu'à la personne, dans la dizaine de
l'infrastructure : `0.10.4`.

**Relevé — où les comptes naissent.** `lib/sis/poussee.ts` crée le compte
Stalwart à l'inscription (`x:Account/set`, `create`) et le met à jour
ensuite, au nom de qui inscrit : le plafond s'y pose, selon le statut. Le
garde-fou du 3 oct. a été posé à la main sur 231 comptes (0.40, F1).

**Relevé — Stalwart ne compte que des octets par compte** (`maxDiskQuota`,
courrier et fichiers mêlés) ; ses autres quotas comptent des objets
(`maxFiles`). Le quota de Sadik, hors courrier, se compte donc au socle.

**Question** — plan § 4 : prévenir à 80 % ; le dépassement en pleine
publication.

**Question → réponse (Sadik).** Prévenir à 80 % : la jauge du rail le
fait déjà (`StorageQuotaCircle`, aujourd'hui sur le quota de Stalwart).
Le professeur qui dépasse : refuser, expliquer, prévenir l'administration ;
un plafond propre à la personne dans la console d'administration, et un
module complet des plafonds — d'où un lot de plus.

## 3 oct. 2026 — compter (lot 2)

**Relevé — l'ordre de grandeur.** Courrier compris, les 195 élèves tiennent
1 Mo à eux tous, les 35 professeurs 16 Mo, le Drive du centre 2,3 Mo. La
mesure peut se faire exacte, à la demande : rien à précalculer.

**Contradiction — le plan dit « le relais vers Stalwart pour *Files* ».**
Ils sont trois à y écrire : le relais JMAP du socle (`/jmap`, dépôt puis
`FileNode/set`), le relais WebDAV (`/api/webdav`, `PUT`) et WOPI (la suite
bureautique qui enregistre). Le refus du lot 3 se pose aux trois, sans quoi
le quota se contourne par la porte d'à côté.

**Chemin écarté — `usedDiskQuota` de Stalwart.** Il existe sur chaque
compte, mais il mêle courrier et fichiers : le quota de Sadik est hors
courrier. Le socle additionne lui-même la taille des fichiers.

**Chemin écarté — une mesure de la nuit pour tous.** Aucun compte de
service ne lit les fichiers personnels de chacun, et c'est voulu. La
mesure se fait au nom de la personne, à chaque fois qu'elle a lieu, et la
dernière se garde en base pour le module des plafonds.

**Contradiction — le relevé de l'ordre de grandeur, ci-dessus, ne fonde
rien** (Sadik, 3 oct.). La plateforme n'est pas en production : ce qu'elle
contient ne dit rien de ce qu'elle tiendra, et aucune règle ne s'établit
dessus. Le choix de mesurer à la demande tient pour une autre raison : la
mesure est exacte, et son coût se borne à l'arbre de la personne — ses
fichiers, son dossier —, jamais à celui de la plateforme. Ce qu'il en
coûte de la refaire impose une règle au lot 4 : **la jauge lit la dernière
mesure gardée**, elle ne mesure pas à chaque page ; la mesure se refait au
dépôt, là où le refus en a besoin.

## 3 oct. 2026 — refuser (lot 3)

**Chemin écarté — mesurer un `COPY` WebDAV.** Copier un dossier en
duplique tout le contenu, et sa taille ne se connaît qu'en parcourant
l'arbre. Aucun écran ne se sert plus du relais WebDAV (*Files* passe par
JMAP) : le `COPY` est fermé à qui a un quota, le `PUT` exige sa longueur.

**Chemin écarté — se fier à la taille que déclare le client.** Le client
de *Files* envoie `size` avec le fichier ; n'importe quel client peut y
écrire ce qu'il veut. La taille se lit chez Stalwart (`Blob/get`).

**Chemin écarté — laisser passer un dépôt quand la mesure échoue.** Un
dépôt qu'on ne sait pas mesurer est refusé : le téléversement aurait
échoué de toute façon si Stalwart ou la base ne répondaient pas.

**Contradiction — à qui pèse un dépôt ?** Le plan compte la place de
chacun dans *son* dossier. Deux cas s'en écartent, et le dépôt est
jugé sur le quota de **qui dépose** : un collègue qui écrit dans la
publication d'un autre (le fichier va dans le dossier de l'auteur), et
un dépôt dans le compte d'un autre qui l'a partagé (borné, lui, par le
plafond de Stalwart de cet autre).

## 4 oct. 2026 — montrer (lot 4)

**Contradiction — l'avertissement à 80 %.** Le plan (§ 4, Sadik) dit la
jauge du rail réglée pour prévenir à 80 % ; le code la passait à l'orange
au-dessus de 70 %, au rouge au-dessus de 90 %, sans autre avertissement.
Aligné sur ce que Sadik attend : orange dès 80 %.

**Chemin écarté — l'avis envoyé au nom de la personne refusée.** Le
courrier du socle part au nom d'un compte ; envoyé au nom de qui a été
refusé, l'avis aurait rejoint ses messages envoyés. Il part du compte des
tâches du socle, vers les comptes `admin`.

**Contradiction — la bascule construit l'arbre de travail, pas le
commit.** Le lot 4 basculé, le code du lot 5, écrit pendant la
construction et pas encore commité, est parti avec lui — avant sa
migration (0105). Trois minutes durant, toute lecture de
`quotas_personnels` échouait : inscriptions, jauge, et chaque dépôt dans
*Files*, que le relais refuse quand la mesure échoue. Seuls deux comptes
jetables l'ont rencontré ; la migration, additive, a été passée aussitôt.
Règle tenue depuis : rien d'un lot suivant dans l'arbre pendant une
bascule.

## 4 oct. 2026 — le module des plafonds (lot 5)

**Question à Sadik — le plafond des professeurs laisse-t-il une place au
courrier ?** Élève : quota du socle 250 Mo, plafond de Stalwart 500 Mo —
250 Mo pour le courrier. Professeur : 1 Go et 1 Go — rien pour le
courrier : un professeur qui remplit son quota ne reçoit plus de
messages. Le module refuse un plafond sous le quota, il ne choisit pas
la marge. La valeur se règle désormais dans le module.

**Chemin écarté — attendre la nuit pour appliquer un plafond changé.**
Le professeur dont le plafond est relevé doit pouvoir déposer tout de
suite : le changement s'aligne aussitôt dans Stalwart, au nom de
l'administrateur ; ce qui échoue, la nuit le rattrape.

## 4 oct. 2026 — recette (lot 6)

**Contradiction — l'élève « dépose à l'aveugle » dans le Drive du centre
(plan § 2, d'après 0.40, F3).** Par l'écran, il n'y parvient pas : dans
*Partagés avec moi*, le client de *Files* dépose toujours dans le compte
de qui agit, le dossier partagé pour parent, et Stalwart refuse
(`invalidProperties`, `parentId`) — pour tout le monde, professeurs
compris. Le chemin ouvert était celui d'une requête JMAP adressée au
compte `lms` : c'est celui que le relais ferme (lot 3). Le message
« lecture seule » ne s'affiche donc que pour un retrait ou un renommage
dans ce compte.

**Chemin écarté — éprouver ce message en supprimant le dossier partagé
d'une vraie classe.** Si les deux gardes (le relais, les droits de
Stalwart) avaient failli, la classe perdait ses documents ; la porte a
été éprouvée par requête directe au lot 3.
