# Journal — 0.42

## 3 nov. 2026

**Contradiction — le LMS écrit ses règles d'accès deux fois.** En base, et
en partages Stalwart que ses écrans lisent avec les droits de qui regarde ;
la seconde fuit dans *Files* (relevé 0.20.8 : 67 racines chez la direction,
des semaines de colle vides). Le Mur (0.66) sert déjà ses fichiers par le
socle, sans partage.

**Chemin écarté — corriger partage par partage** (0.20.8 : taire `Colles`,
retirer son partage). Chaque correctif en déplaçait l'effet ailleurs.

**Question — cinq points avant tout code** (plan, § 5) : où vivent les
fichiers publiés, les collègues en écriture, les espaces communs, la
bibliothèque du centre, le dossier TIPE. Posées à Sadik.

**Question — l'audit d'abord** (Sadik, 3 nov.) : aucun écran privé de son
contenu, aucune perte, les décisions croisées avec la doc, les capacités
bureautiques poussées. Rendu : `audit.md`.

**Contradiction — le plan sous-estimait l'écriture.** L'auteur publie, le
colleur dépose, l'élève dépose son TIPE avec leurs propres droits Stalwart :
retirer ces partages arrête la publication (audit, § 1.3). Question 6.

**Contradiction — dix fichiers sans ligne en base**, dans des dossiers de
publication orphelins (audit, § 2). Une bascule qui reconstruirait le Drive
depuis la base les effacerait : rien ne se supprime.

**Relevé — le brouillon JMAP FileNode ne se lit pas** (IETF, 403, toutes
versions) ; le source et les tests de Stalwart `v0.16.24` en tiennent lieu.

**Question — l'affichage, pas les partages** (Sadik, 3 nov.) : « mes
demandes […] concernent essentiellement l'affichage. Stalwart peut
continuer à assurer le partage pour les écrans qui en ont besoin. » Le plan
est refondu : aucun partage ne se retire, aucun écran du LMS ne change ;
*Files* montre une liste fermée du Drive du centre, *Mes publications* est
une vue. Restent quatre questions (plan, § 5).

**Chemin écarté — le socle sert toutes les pièces** (premier plan, lot 3).
Sept écrans et huit routes à reprendre, une bascule des partages : sans
objet, puisque les partages restent.

**Question — ne pas trop simplifier** (Sadik, 3 nov.) : « l'ancien système
des partages est suboptimal. » Le plan reprend le partage lui-même (§ 3) :
un calcul unique du partage voulu par genre de nœud, une réconciliation de
nuit, la limite des 32 destinataires, les portes, les espaces d'équipe, le
repartage depuis *Files*, la suppression. Stalwart reste le gardien des
accès ; chaque étape se fait sauvegarde d'abord, relevé avant et après.

**Question — réponses** (Sadik, 3 nov.) : espaces communs montrés ;
bibliothèque du centre montrée et éditable dans *Files* ; une publication a
son dossier partagé à son public, son texte est un fichier ; on reste sur
Stalwart 0.16.24, le chantier se lance en période de basse activité ; la
corbeille, oui. La durée de garde (30 jours) est une proposition, non une
réponse.

**Contradiction — le texte en fichier contre le plan de la veille.** Le
dossier d'une publication, qu'on taisait (§ 2.3), devient un partage
explicite de son auteur, donc montré ; le Mur quitte le modèle de 0.66
(servi par le socle, sans partage) ; la limite des 32 destinataires devient
un préalable. L'épreuve point par point est au plan, § 2.4.

**Question — réponses** (Sadik, 3 nov.) : le dossier d'une publication vit
chez son auteur, qui l'édite dans *Files* et peut le supprimer — « ils y ont
droit » ; les planches de colle restent en base ; la recherche combine
Stalwart et la base, un moteur d'indexation viendra à part ; la corbeille,
30 jours.

**Contradiction — la disposition juridique contre 0.20 et 0.36.2.**
`confier` transmettait d'office les publications d'un partant ; un article
publié ne pouvait plus être retiré par son auteur, et sa copie faisait foi.
Les trois tombent ; la règle de 0.36.2 est posée à Sadik pour confirmation.

**Contradiction — un compte personnel partagé à un groupe.** Les portes de
0.21 existent parce qu'un membre de groupe n'entrait dans un compte partagé
qu'à la réécriture de ses appartenances. Chaque professeur qui publie
devient un tel compte : la mesure (lot 7) précède la bascule (lot 10).

**Chemin écarté — `Mes publications` comme vue sur le Drive du centre**
(plan de la veille, § 2.2) : un partage commun, c'est le problème de départ.

**Question — réponse** (Sadik, 3 nov.) : la règle de 0.36.2 tombe, articles
et tutoriels compris. Le fond : « la plateforme n'est pas un site web qui
offre du contenu et le pérennise, c'est un espace de communication qui
s'appuie sur les us du métier » — dans la suite de 0.20.7.

## 3 nov. 2026 — lots 1 à 4

**Relevé — la lenteur est la répétition.** Huit lectures entières à
l'ouverture de *Files*, deux par navigation, pour un compte de deux nœuds ;
`FileNode/changes` répond en 3 à 8 ms (`mesures.md`).

**Contradiction — l'arbre de 0.20.8 « se retire » (plan, lot 4).** Sans les
noms au-dessus, la direction verrait cinq dossiers TIPE nommés « 2026-2027 »
côte à côte. Les noms des dossiers au-dessus d'une racine de la liste fermée
restent, portés par la nouvelle route (`/api/fichiers/racines`) ;
`/api/fichiers/chemins` se retire.

**Contradiction — le compte des tâches est membre du Drive du centre.** Il
y rédige (témoignages, sujets, Mur) : la liste fermée ne s'applique pas à
lui.

**Contradiction — « une navigation où rien n'a changé ne fait aucun
appel » (plan, § 4) n'était pas tenu.** La vidéo de Sadik (3 nov., 22 h 53) :
le volet suit le clic de 1,5 à 2 s. Chaque navigation demandait encore
`FileNode/changes`, compte après compte, aller-retour par aller-retour
depuis son poste. La poussée ne couvre que le compte personnel (SSE) ;
les comptes partagés ne s'y annoncent pas. D'où : une liste vérifiée il y a
moins de 30 s sert sans appel ; ses propres `FileNode/set` et `/copy`, la
poussée et *Actualiser* l'oublient ; les comptes se lisent en parallèle.

## 7 nov. 2026 — le Mur reste à la plateforme

**Contradiction — la règle de 0.36.2, étendue à tort.** Le 3 nov., la
question demandait si la règle tombait « aussi pour les articles du blog et
les tutoriels » ; la réponse argumentait sur les cours (« un prof n'est pas
obligé de fournir son cours à la direction »), et le plan l'a étendue au
blog. Ni le code ni le plan de 0.36.2 n'avaient suivi : l'auteur d'un
article publié ne le retire pas.

**Question — réponse** (Sadik, 7 nov.) : « le prof est tenu de publier des
documents pédagogiques pour les élèves mais il conserve le choix de ne pas
laisser la direction y accéder. Le Mur est un espace de publication non
obligatoire et tout ce qui y entre doit se faire par choix mais ne peut plus
être retiré. » Les articles, les tutoriels et les annonces sont à la
plateforme ; la copie de l'article dans le compte `lms` fait foi (0.36.2,
gardée telle quelle plutôt que la base). Le lot 10 ne porte plus que le LMS.

## 7 nov. 2026 — lot 5, le relevé à blanc

**Relevé** (tâche `partages`, 23 h) : 871 nœuds dans `lms`, 856 partagés.
Toutes les règles tiennent — publications, dossiers de professeur, `Colles`
et dépôts, cahier, espaces, portes, racines, TIPE —, sauf **8 pièces** ;
353 nœuds ont recopié le partage de leur parent ; **2 sans règle**.

**Contradiction — les pièces posées à la création d'une publication n'ont
pas de partage propre** (`creerPublication` → `poserLesPieces` sans
`partage`). Stalwart leur recopie celui du dossier de catégorie, qui ignore
les co-auteurs et l'auteur d'un espace commun ; une pièce ajoutée ensuite,
elle, reçoit `partageDe(…, false)`. L'accès n'en souffre pas — le dossier
de la publication porte les bons droits, et ses enfants en héritent —, mais
c'est le défaut « copie à la création » du § 3, et une archive rabattue en
lecture garde, sur ces pièces, un partage qui n'est pas le sien.

**Contradiction — les portes ne sont pas au compte des tâches.** Posées
avant 0.15, elles ont pour titulaire `admin@`, qui n'entre plus par mot de
passe. « Une porte posée n'est plus touchée » : le relevé ne vérifie que le
groupe en lecture.

**Sans règle** : `banques/<professeur>` (aucun code ne le pose plus ; un
reste d'une fonction retirée) et `communs/physique-mp/DL/Mec sup et spe`
(un des dix orphelins de l'audit). Rien ne se supprime : à Sadik.

## 7 nov. 2026, 23 h — lots 5 et 6 pour de vrai

**Question — réponse** (Sadik) : « L'heure creuse c'est maintenant. Il
vaut mieux ne pas retarder encore plus la migration du 0.42. » Pour les
nœuds sans règle : « conserve des copies mais fais selon ce qu'impose la
nouvelle logique des partages ».

- `banques/<professeur>` : la banque gelée de 0.30, déjà reprise dans le
  `Contenu/Banque` de son auteur à sa première lecture (`migrer`). Rangée
  sous `À ranger/`, sans partage — rien d'effacé.
- `communs/physique-mp/DL/Mec sup et spe` : du contenu d'équipe dans un
  espace commun, que *Files* montre (§ 2.3). Il reste ; le relevé a sa
  règle.
- Les 8 pièces : réparées (ajouts seuls). Relevé suivant : tout conforme,
  rien sans règle. La réparation passe chaque nuit à 5 h 40.

**Chemin écarté — retirer ce qui est « en trop »** dans la réparation : un
auteur peut avoir partagé lui-même depuis *Files* ; c'est le garde-fou du
lot 8. Le relevé le dit, la nuit n'y touche pas.

## 8 nov. 2026 — lot 8

**Chemin écarté — marquer la publication supprimée et la filtrer.** Dix-sept
fichiers lisent `lms_publications`, sans compter les annonces et les
notifications : un filtre oublié aurait montré ce que l'auteur avait voulu
retirer. La corbeille garde un instantané de la publication en base, table
par table ; la suppression reste ce qu'elle était, et *Rétablir* réinsère
(`jsonb_populate_recordset`). Éprouvé sur la base, dans une transaction
annulée : quatre publications (pièces, cohortes, conversions, documents,
fil) reviennent à l'identique.

**Chemin écarté — effacer au terme.** « Rien ne se supprime » (audit, § 2) :
au bout des trente jours, le dossier se range à part.

**Contradiction — l'annonce d'une publication** ne se rétablit pas avec
elle : elle suit la publication en cascade, comme avant. Elle annonçait un
moment ; la publication rétablie ne prévient personne une seconde fois.

## 8 nov. 2026 — lot 7, les mesures

**Contradiction — le défaut de 0.21 tient sur 0.16.24.** Un compte qui
partage *pour la première fois* à un groupe n'entre pas dans la session des
membres déjà là ; il y entre quand leur appartenance change (retirée puis
remise ; réécrite à l'identique, rien). Un partage direct à une personne se
voit aussitôt ; un compte déjà vu par le membre montre aussitôt ses partages
suivants. Le compte d'un groupe (son espace) se voit de ses membres.

**Conséquence pour le lot 10** : chaque professeur qui publie chez lui
devient un compte neuf pour les groupes de ses élèves. Sans un remède, ses
élèves ne verraient rien. Question posée à Sadik.

**Contradiction — `maxShares` vaut 42**, et non 32 comme le plan le disait.

**Question — réponse** (Sadik, 8 nov.) : le remède au compte neuf partagé à
un groupe — **le socle réécrit** : à la première publication d'un professeur
vers un groupe, il retire puis remet l'appartenance des membres, une fois
par couple compte/groupe, avec un rattrapage la nuit.

**Question — réponse** (Sadik, 8 nov.) : le départ. « La règle FOUNDATIONS
concerne surtout les élèves. Leurs départs ne doivent pas provoquer la
suppression de leurs données (qui sont la responsabilité du centre). […] Un
prof qui part emporte avec lui ce qu'il a retiré (donc du LMS), sans
condition. Ce qu'il laisse survit à son départ et devient la propriété d'un
compte de service (lms@ ou un compte spécifique) servi au nom du service aux
élèves. Un prof remplaçant n'hérite pas. Il peut voir comme les élèves mais
ne devient pas propriétaire. » Le plan disait « son départ l'emporte » : il
est corrigé (§ 2.2) ; `confier` (0.20) devient le passage au compte de
service.

## 8 nov. 2026 — lot 10.4

**Épreuve** (jetables seuls, aucune classe, détruits ensuite) : un
professeur crée une publication, une pièce, un lecteur nommé. Le dossier est
dans `Mes publications/Français/Cours/Épreuve 10.4` de son compte ; le
lecteur voit ce compte aussitôt et lit la pièce ; à la corbeille, il ne la
lit plus ; rétablie, elle revient dans le même compte.

**Contradiction — un nœud ne désigne que les blobs de son compte** (à
craindre, non mesuré) : la reprise des pièces d'une publication encore dans
`lms` vers une nouvelle, chez l'auteur, aurait désigné un blob de `lms`. La
reprise recopie le fichier quand les comptes diffèrent.

**Chemin écarté — lire tout le compte de l'auteur pour le relevé.** Ce
serait lire ses fichiers personnels ; le relevé ne lit, en son nom, que le
dossier et les pièces de la publication, par identifiant.

## 8 nov. 2026 — lot 10.5, la copie

**Relevé** : 55 publications de cours, 9 auteurs, 104 pièces ; aucune en
attente, aucune archive. Sauvegarde de la base d'abord
(`manuelle-2026-11-08T10-20-39Z`). Une publication d'abord (de Sadik), puis
les autres : **55 copiées chez leurs auteurs, chaque fichier relu et
comparé (SHA-256)**. Relevé : aucun écart ; les 159 nœuds sans règle sont
les originaux (55 dossiers, 104 pièces), laissés en place.

**Contradiction — la réécriture des appartenances se sent pendant qu'elle
se fait.** 7 copies ont échoué au premier passage (« le document de
session ne dit pas le compte de fichiers ») et la tâche suivante n'a pas
trouvé le compte `lms` : des sessions ouvertes pendant que le remède
retirait une appartenance. Passager : relancées, les 7 sont passées. Rien
n'avait été écrit pour elles. **Chaque promotion touchée a été recomptée
contre ses inscrits** (MP1 28, MP2 29, MPS 32, MPSI 24/21/21/21, ECS1 7) et
la direction (3) : aucune appartenance perdue.

**Chemin écarté — 10.6, la description en fichier** (Sadik, 8 nov. : « je
n'aime pas 10.6 […] à cause de la sortie de la base. À la rigueur la
description peut être automatiquement convertie en une donnée YAML du
fichier racine »). La plupart des publications n'ont pas de fichier racine
— des PDF, des pièces bureautiques — : la description serait tantôt en
YAML, tantôt en base. Elle reste en base, où elle est ce que l'auteur a
écrit (AGENTS.md) et part avec la publication. Le YAML d'un document
Markdown reste la voie, si elle doit un jour vivre dans Files.

## 8 nov. 2026 — lot 9

**Contradiction — « le LMS montre "retirée par son auteur" à qui l'avait »**
(§ 2.4) supposait de garder une trace de la publication. « La plateforme ne
garde rien de ce qu'il a retiré » (FOUNDATIONS, 8 nov.) l'emporte : elle
quitte le LMS, sans trace à l'écran ; la trace du SIS, seule, le note.

**Chemin écarté — tenir une absence de `lireNoeuds` pour une suppression.**
Il rend une liste vide aussi sur une réponse d'erreur : une panne aurait
retiré des publications. `absents` ne croit que le `notFound` de Stalwart.

## 8 nov. 2026 — la suite en question

Sadik juge l'ensemble trop délicat à maintenir ; une prospection est
ouverte (0.42.1, « le socle sert le LMS »), à discuter avant toute
exécution. Le rangement des originaux, prévu le 9 nov., est suspendu.

## 8 nov. 2026 — la clôture

**Question — réponse** (Sadik) : « 0.42.1 ne sera pas lancé dans
l'immédiat […] 0.42 doit être fermé. » Le rangement des originaux, confié
une heure plus tôt à 0.42.1, revient ici et se fait : 55 dossiers
(159 nœuds) sous `À ranger/`, sans partage.

**Contradiction — la vérification « retirée par son auteur » faisait
répondre Stalwart 429** : une requête par publication. La garde a tenu,
rien n'a été retiré ; elle lit désormais une fois par auteur.
