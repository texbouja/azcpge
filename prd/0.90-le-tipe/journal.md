# 0.90 — Journal

## 23 oct. 2026

**Chemin écarté — le TIPE comme cohorte.** Tentant : une série *TIPE* par
classe, une cohorte par matière, l'encadrant en animateur — la partition
« un élève, une matière » viendrait de `cohortes_membres_partition`.
Écarté : l'exception d'encadrant est **par élève**, et une cohorte n'a
qu'un jeu d'animateurs ; il faudrait une cohorte par exception, que le
changement de matière devrait défaire. Le lien est personne → personne :
une table des sujets (`annee`, `eleve`, `matiere`, `titre`,
`encadrant_id` nul = celui de la classe), et un « sur qui » `encadre` dans
les droits, dérivé d'elle.

**Chemin écarté — recopier l'encadrant de la classe.** L'encadrant d'une
classe nul = le professeur de l'affectation (même idiome que
`seances.remplacant_id`, 0010). Le recopier figerait un changement de
professeur.

**Contradiction — une séance n'a qu'un professeur.** Le responsable d'une
séance est `COALESCE(s.remplacant_id, a.personne_id)` par sa matière
(`lib/taches-dues/appel.ts`). La séance TIPE n'a pas de matière et
plusieurs encadrants : l'appel et la poussée vers les agendas des
professeurs doivent apprendre à la lire. Q4 du plan.

**Question — les six points du § 8 du plan**, posés à Sadik le 23 oct.

**Question — réponses de Sadik (23 oct.)** aux six points : Maths et
Physique seules encadrent ; plusieurs encadrants d'une matière par classe,
l'officiel par défaut, changé dans la carte ; titre par l'élève, matière
et encadrant par superStaff, changement de matière sur demande ; un appel
par encadrant ; pièces de l'élève seul ; Q6 comme recommandé. Reportés au
§ 9 du plan.

**Contradiction levée — désignation hors de la classe.** Si la carte
désignait n'importe quel professeur, il n'assisterait pas à la séance
(« tous les encadrants y sont présents »). La désignation se fait donc
parmi les encadrants de la classe dans la matière ; la direction en
ajoute un d'abord. Lecture de l'agent, à confirmer à la recette.

**Question — l'appel des élèves sans encadrant** (plan § 8), posée le
23 oct.

**Question — réponse de Sadik (23 oct.) : la section TIPE.** Période
officielle par niveau ; étapes à échéances par niveau, noms génériques
(rubriques inconnues) ; trois écrans — *Échéances*, *Encadrement* (carte
par encadrant, élèves cochés par classe, ce qui fixe la matière), *Suivi
des élèves*. Plan réécrit (§ 1, 2, 7, 9).

**Chemin écarté — matière posée sur la carte de l'élève, puis encadrant
désigné.** Remplacé par l'encadrement : la matière de l'élève est celle
de l'encadrant qui le coche. Plus d'« officiel » stocké par classe : les
encadrants par défaut se lisent dans les affectations Maths/Physique ;
les encadrants d'une classe = par défaut ∪ ceux qui y encadrent un élève.
La contradiction « désignation hors de la classe » tombe : cocher un
élève d'une classe y fait de l'encadrant un encadrant de la classe.

**Question — échéances dans l'Agenda, étapes par niveau** (plan § 8, Q2
et Q3), posées le 23 oct. Précédent : `colloscope-niveaux.ts`, bornes par
niveau publiées comme périodes de l'Agenda.

**Question — réponse de Sadik (23 oct.).** Pas de période TIPE : l'année
des cours. Les échéances vivent dans l'Agenda du centre ; par niveau ;
celles du concours (SCEI, 2e année) et celles du centre. Plan réécrit ; la
section TIPE n'a plus que *Encadrement* et *Suivi des élèves*.

**Chemin écarté — écran *Échéances* dans la section TIPE.** Une échéance
est une période de l'Agenda (`periodes` : libellé, `debut_le`/`fin_le`,
`heure_debut`/`heure_fin`, `periodes_classes`) de nature `tipe`, qui ne
descend pas en séances. Le niveau se dit par les classes visées. À
vérifier au lot 3 : que `heure_debut`/`heure_fin` d'une période de
plusieurs jours se lisent comme ouverture et clôture (SCEI : 9 h → 14 h).

**Question — réponse de Sadik : les étapes par niveau, d'après SCEI.** `scei-concours.fr/tipe.html`
charge son texte en JS depuis `pages/tipe_reglement_2018.html` (lu par
curl). Étape 1 15 janv. 9 h → 5 févr. 14 h (encadrant, titre, MCOT,
groupe) ; Étape 2 25 févr. 9 h → 9 juin 14 h (biblio, présentation PDF,
DOT) ; Étape 3 11 → 19 juin 14 h (validation par l'encadrant sur
lycees.scei-concours.fr). Épreuve 22 juin → 18 juil. (MP, MPI, PC, PSI).
Thème 2026 « Cycles, boucles ». Dates 2027 non publiées au 23 oct.

**Question — le travail en groupe** (SCEI, étapes 1 et 2), plan § 8,
posée le 23 oct. La feuille *Sans encadrant* est prise sans réponse
explicite (Q de l'appel restée ouverte, réponse 1 portait sur la
période).

## 23 oct. 2026 — lot 1, premier passage de la mesure

**Chemin écarté — la méthode de ce passage.** Scripts hors du dépôt (un
préparateur sous l'admin de secours, un mesureur qui signe un jeton au nom
de chaque jetable par `jetonAuNomDe`) ; le mesureur **devinait les
principaux** d'après les droits lus dans `shareWith` — B ne lit pas le
partage du nœud qu'il reçoit. Après M7 (la direction reprend le partage),
B ne voit rien et l'élève perd l'écriture : cohérent avec un `shareWith`
réécrit sur un principal vide. M7 à M9 ne sont pas retenus ; les lignes
`error` venaient de pièces jamais créées. Seule la fin du relevé a été lue.
Sadik suspecte la méthode plus que Stalwart : la mesure se reprend dans une
autre session. Deux refus du classifieur en route (le lancement sous
`deploy` avec l'admin de secours, la lecture de la base) : non contournés.

**Contradiction — l'élève détruit son propre dossier.** M10 : avec le
droit d'écrire (`mayDelete` compris), l'élève détruit `eleve/` et son
contenu (`ok`). Indépendant du défaut ci-dessus — le partage de l'élève
n'avait pas été touché avant M7. À confirmer, puis parer (lots.md, lot 1).

**Restes à détruire avant de reprendre** (par identifiant, puis
recompter) : les quatre boîtes `epreuve-tipe-{eleve,prof-a,prof-b,direction}@`
et leurs identités dans le socle ; dans le compte `lms`, la racine
`epreuve-tipe-090/` (reste `entree-b/`, `eleve/` détruit par M10).

**Question — réponse de Sadik (23 oct.) aux deux points du § 8.**
Pas de travail en groupe : un dossier par élève, pièces répétées au
besoin. L'élève est maître de ses documents, destruction du dossier
comprise ; la sauvegarde de la nuit suffit. Plus de parade : M10 devient
un comportement admis. Conséquence ajoutée au plan § 4 : un dossier
détruit se repose vide, avec ses partages, par la tâche de nuit — l'élève
ne peut le recréer (créer un dossier partagé exige `mayShare` sur le
parent, 0.21). Mesure 6 de `lots.md` reprise en conséquence.

## 23 oct. 2026 — lot 1, la mesure reprise

**Relevé.** Les quatre boîtes d'essai réemployées, au nom de chacune
(`jetonAuNomDe`), les principaux lus par `Principal/query` ; `sisadmin@`
pose sous `epreuve-tipe-090/eleves/<élève>/TIPE/2026-2027`, partage
{sisadmin TOUT, élève ECRITURE, A LECTURE, direction LECTURE}. Conformes :
l'élève dépose, crée un sous-dossier, y dépose ; il ne voit pas `TIPE/` ;
A et la direction lisent, sous-dossier compris ; B non (liste, `get`,
téléchargement 404) ; l'élève ne partage ni le dossier ni une pièce
(refusé) ; B et la direction ne retirent rien ; l'élève retire une pièce,
détruit son dossier ; `sisadmin@` le repose, l'élève y dépose, le lecteur
y lit.

**Contradiction — un partage se recopie sur chaque nœud à sa création.**
`shareWith` d'une pièce = celui du parent au moment où elle est créée.
Réécrire celui du dossier laisse les pièces existantes à l'ancien lecteur
(B lisait encore au bout de 11 min) et en prive le nouveau. Le « dossier
partagé avec son sous-arbre » de 0.21 ne vaut qu'à la création.
Réécrire le dossier **et chaque descendant** d'un seul `FileNode/set` :
l'ancien lecteur perd tout aussitôt (`get` vide, téléchargement 404), le
nouveau lit tout, l'élève garde l'écriture. Plan § 4 repris.

**Chemin écarté — un cache des droits.** Hypothèse tirée de 0.21 (mesure
17.7) : réécrire `memberGroupIds` (même valeur, au nom de `sisadmin@`, qui
porte la capabilité d'administration) ne retire rien à B — la cause était
la recopie ci-dessus, non un jeton en cache.

**Chemin écarté — la direction reprend le partage en son nom.** Exigeait
lecture, partage et renommage pour `direction@` (0.21, R, S), le
titulaire dans chaque `shareWith` (M.2), et un membre de la direction
d'essai dans le groupe de production pour le mesurer. `sisadmin@` pose et
repartage, comme les portes ; la direction ne garde que la lecture.
Le geste reste tracé au nom de qui le fait (0.18).

**Relevé — détruit, recompté.** Racine d'essai (`o3`), boîtes `bbo`,
`bbp`, `bbq`, `bbr` (noms vérifiés avant, au nom de `sisadmin@`), quatre
identités du socle par id. Socle `epreuve-tipe-*` : 0 ; Stalwart : 0 ;
annuaire : 300.


## 23 oct. 2026 — lots 2 à 4

**Question — les classes du TIPE.** Les ECS ont un professeur de Maths :
les lire comme encadrants par défaut les mettrait dans *Encadrement*.
Lecture de l'agent : les classes du TIPE sont celles qui ont sa séance
(une règle `tipe` de l'année), et celles dont un élève est déjà encadré ;
sans séance posée, *Encadrement* est vide. À confirmer.

**Chemin écarté — l'échéance en une seule plage dans le calendrier.**
De l'ouverture à la clôture, elle barrerait chaque jour de l'agenda d'un
téléphone (Étape 2 : trois mois et demi). Deux instants, `PT0S`, titrés
ouverture et clôture ; la comparaison tient une durée nulle relue
autrement (`PT0H`, absente) pour égale, faute d'avoir vu ce que Stalwart
rend.

## 23 oct. 2026 — lots 5 à 9

**Contradiction — l'agenda des encadrants.** Le plan (§ 1, § 5) fait
descendre la séance « dans l'agenda de chacun de ses encadrants ». Le
dépôt ne pousse rien dans un calendrier personnel : la séance va au
calendrier du groupe de la classe, et un professeur lit sa semaine dans
*Ma semaine*. La séance TIPE y paraît pour chaque encadrant de la classe.

**Chemin écarté — le rappel d'appel de 0.04.2.** `seances.rappel_appel_le`
n'est plus lu nulle part : le rappel vit dans *Mes tâches* (0.29). Une
tâche par feuille TIPE (`appel:<séance>:<feuille>`) ; *Sans encadrant*
va aux encadrants par défaut de la classe. `tipe_feuilles.rappel_appel_le`
reste sans usage.

**Contradiction — les données personnelles (0.17).** Le plan § 5 parle de
« ce que l'élève reçoit de lui » ; 0.17 n'a posé qu'une politique, sans
export. Le TIPE y est nommé (`site/confidentialite.html`) ; la page en
ligne est sous `/var/www`, hors de portée sans `root`.

**Contradiction — la démonstration.** Aucune classe de démonstration en
base au 23 oct. (effacée). `scripts/demo-poser.ts` porte un TIPE entier,
sauf les pièces, qui ne se déposent qu'au nom de l'élève. Les écrans
réels (Encadrement, Suivi pour la direction) écartent la classe et les
personnes de démonstration ; un compte de démonstration ne voit qu'elles.

## 23 oct. 2026 — lot 10, la recette

**Relevé.** Deux bascules (la seconde pour *Ma semaine*, « TIPE · TIPE »).
`recette.scolarite@` en staff+superStaff le temps de la recette, puis
rendu à staff, reconnecté une fois (`roles_copies = staff`), mot de passe
et sessions détruits. Démonstration reposée (`--poser --base`) : absente
avant. Les routes du suivi rendent, au professeur de démonstration, ses
deux élèves et la demande ouverte ; à l'élève, sa carte, `ecrit: true`.

**Question — la démonstration** : la garder posée pour essayer le TIPE
par *Voir comme*, ou l'effacer comme elle l'était ?

## 24 oct. 2026

**Contradiction — deux échéances réelles portent des identifiants de
démonstration.** `demo-tipe-centre` et `demo-tipe-concours`, posées par
`demo-poser.ts`, ont été renommées et données à MP*, MP1, MP2 (DÉMO
gardée). `demo-poser.ts --effacer` ou `--poser` les retirerait avec la
classe DÉMO (`sesPeriodes`). Étape 2 (25 févr. 9 h → 9 juin 14 h) et
Étape 3 (11 → 19 juin 14 h), concours, posées pour MP*, MP1, MP2 aux dates
SCEI 2026 reportées en 2027 (2027 non publiées), comme l'Étape 1.
