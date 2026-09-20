# 0.03 — journal

**Contradiction (ouverture, 19 sept.) — le schéma de cpgesis promet plus qu'il
n'a porté.** L'inventaire du modèle précédent vit sous forme exécutable
(`scripts/reprendre-cpge.mjs`) et annonce que « le temporel reste au dump ».
Contrôle fait sur le dump lui-même (`/opt/cpge/.build/sauvegardes/`,
`COPY … FROM stdin`) : **16 tables sur 28 sont vides**. Ont des données :
`seances` 3567, `regles_seance` 133, `periodes` 3, `periodes_classes` 27,
`presences` 58, `jetons_calendrier` 1, plus le non-temporel déjà repris.
Vides : devoirs, notes, grilles, coefficients, appréciations, conseils,
décisions, colles, colle_eleves, presences_colle, notifications, préférences,
remises, periodes_matieres, parametres, sessions_revoquees.

Le périmètre se déduit donc de **l'usage**, pas du schéma — et l'usage
coïncide avec les trois fonctions que Sadik nomme.

**Constat — `seances` ne porte pas de matière.** Colonnes : `type`, `annee`,
`classe_id`, `groupe_id`, `tutor_id`, `debut`, `fin`, `salle`. La matière vit
sur `regles_seance`. Conséquence directe pour l'emploi du temps : il cite la
matière de la règle, il ne la répète pas 3 567 fois.

**Constat — les heures sont déjà murales.** `seances.debut/fin` sont des
`timestamp` sans fuseau, et `regles_seance` porte `debut_le date` +
`heure_debut/heure_fin text`. Rien à convertir à la reprise ; le risque est
d'y toucher, pas de les laisser.

**Contradiction — le professeur ne se déduit pas toujours.** L'idée de tirer
le tutor des affectations (classe × matière) tient **67 fois sur 68** :
`MPSI1` + `Physique` porte deux professeurs (TIGHIOUART Aicha,
HIBATOUALLAH Mohamed). Une règle qui marche 67/68 s'installe puis trahit une
fois, en silence. **Question posée à Sadik** (plan § 7) : les deux se
partagent-ils les groupes de TP ? Si oui, `affectations` gagne un groupe et le
trio classe + matière + groupe lève l'ambiguïté.

**Constat — « agenda » chez cpgesis n'est pas un calendrier.** Ce sont les
**périodes de l'année** : ce qui a une durée sans récurrence (trimestre,
vacances, concours blanc, conseil). Deux états — *planifiée* (n'existe que
dans l'écran) et *intégrée* (ses séances sont dans les grilles, les feuilles
d'appel et les téléphones). L'intégration est un bouton distinct de
l'enregistrement, « parce que publier fait sonner deux cents téléphones ».
C'est mot pour mot notre geste explicite (FOUNDATIONS, décision 8) : la
reprise ne change donc pas la logique, elle la retrouve.

**Réponse (19 sept.) — la règle tient, et la base la tient désormais.** Sadik
tranche : jamais deux professeurs d'une même matière dans une même classe ; le
partage, s'il arrive, se dira par des sous-matières (`maths-cours`,
`maths-td`).

L'exception relevée à l'ouverture était **un reliquat, pas un contre-exemple**.
Enquête : l'ancien emploi du temps donnait MPSI1 à TIGHIOUART ; Sadik confirme
qu'HIBATOUALLAH l'a reprise cette année. Et MPSI4 n'avait **aucun** professeur
de physique — ni aujourd'hui ni dans l'ancien système, où elle ne portait que
9 règles contre 21 pour ses sœurs. Les deux anomalies n'en faisaient qu'une.

**Chemin écarté — passer Aicha en chimie**, comme demandé d'abord. Refusé
avant d'être écrit : toutes les classes scientifiques ont leur professeur de
chimie (Khaoula sur MP*/MP1/MP2/MPSI1, Zakaria sur MPSI2/3/4), et MPSI1 est
celle de Khaoula. La modification aurait **déplacé le doublon** de la physique
vers la chimie au lieu de le résoudre. Le relever a fait apparaître la bonne
réponse — MPSI4.

**Décision — l'unicité entre en base** (`affectations_un_professeur` sur
classe × matière × année, migration 0009), éprouvée par le refus. Sans elle,
une règle qui porte une déduction se brise en silence et la déduction désigne
quelqu'un au hasard. L'unicité porte l'année : un professeur change, le passé
reste lisible.

**Contradiction (lot 2) — le pilote a décalé les 3 567 séances de deux
heures.** `postgres.js` reconnaît une chaîne `AAAA-MM-JJ HH:MM:SS`, en fait
une `Date` — donc un **instant**, lu dans le fuseau de la machine — et
l'envoie en UTC. La reprise, lancée depuis une machine en `Europe/Berlin`
(+02), a écrit `06:00` là où le centre dit `08:00`. Constaté à l'œil sur la
première séance, puis mesuré : **toutes**.

Un `::timestamp` explicite n'y change rien : la conversion a lieu **avant**
l'envoi. Ce qui marche est de **séparer la date de l'heure** — ni l'une ni
l'autre ne ressemble à un instant — et de laisser le serveur les rassembler :
`(${jour} || ' ' || ${heure})::timestamp`.

Réparé par effacement et reprise, non par un `+ interval '2 hours'` : le
décalage n'aurait pas été uniforme (l'heure d'été de Berlin finit le 25 oct.,
celle du Maroc le 20 sept.), et une correction arithmétique aurait laissé une
partie de l'année juste et l'autre fausse. **Vérifié exhaustivement** : 3 567
séances, 0 divergence, juin 2027 compris.

C'est la règle d'AGENTS prise au pied de la lettre — *aucun code n'emprunte de
fuseau* — et elle vaut aussi pour les fuseaux qu'une bibliothèque emprunte à
votre place. Les instants, eux (`constatee_le`), portent leur décalage au dump
(`+00`) et leur conversion est légitime : ce sont des instants, pas des heures
de couloir.

**Décisions (lots 3 à 5, 19 sept.) — l'appel.** Sadik tranche deux points qui
changent le modèle, pas seulement l'écran :

1. **On ne se prononce pas sur chaque élève** — présent est l'état courant,
   seul l'absent se note.
2. **Un bouton de validation, et rien avant lui** — sans quoi chaque
   hésitation du professeur (cocher puis décocher) laisserait sa trace.

D'où `seances.appel_le` / `appel_par` : « personne n'est noté absent » et
« l'appel n'a pas été fait » se ressembleraient sans cette marque, et le
second cache une absence. La validation réécrit la feuille en entier — ce qui
n'y figure plus redevient présent — et ne retient que des absents inscrits
dans la classe de la séance : une liste venue de l'écran ne fait pas foi sur
qui appartient où.

Les 58 présences `present` reprises de cpgesis ne sont pas converties : elles
sont l'histoire, et leur séance a reçu sa marque d'appel depuis leur date de
constatation.

**Constat — la déduction du professeur a montré sa vertu.** MPSI1 en physique
affiche Mohamed HIBATOUALLAH sur les 669 séances de l'année sans qu'aucune
n'ait été retouchée : corriger une affectation a suffi. Avec un `tutor_id`
recopié sur chaque séance, il aurait fallu 669 écritures — ou un oubli.

**Constat — l'écran ne fabrique jamais d'instant.** Les heures murales se
découpent (`slice`), elles ne se parsent pas : un seul `new Date(debut)` dans
l'emploi du temps rendrait l'année dans le fuseau du navigateur. Même piège
que celui du pilote au lot 2, à l'autre bout de la chaîne.

**Réponses (19 sept.) — la forme de l'emploi du temps.** Sadik préfère la
présentation d'origine : format calendrier, vues **jour, semaine et mois**.
L'argument est juste — une liste ne montre pas un trou de deux heures le
mardi, une grille le montre d'un coup d'œil. Et l'emploi du temps ne porte que
le temps de travail, ce qui le distingue du calendrier personnel de chacun.

**Chemin écarté — réutiliser `CalendarWeekView`.** Son type d'événement est
pourtant sûr (`CalendarEvent.start` est une chaîne JSCalendar, sans décalage).
Mais l'adapter demandait de fabriquer de faux événements JMAP — `calendarIds`,
`isDraft`, `isOrigin`, participants — pour n'exercer que la grille, et de
faire passer des heures murales par un type qui porte un fuseau. On reprend
ses **mesures** (`HAUTEUR_HEURE = 60`) et son idiome, pas son type.

**Décision — le mois liste, il ne positionne pas.** Une case de mois fait
quelques dizaines de pixels : y placer une séance à l'heure la rendrait
illisible. On y lit ce qu'il y a ; la semaine et le jour disent quand.

**Contradiction (recette) — les séances simultanées se superposaient.** Une
classe dédoublée en TP a deux séances à la même heure (G1 physique, G2 info) :
empilées au même `inset-x`, leurs textes s'écrivaient l'un sur l'autre. Vu à
la capture, pas au code. Corrigé par une mise en colonnes, et **extraite dans
`lib/sis/edt-colonnes.ts`** : la première version vivait dans l'écran et son
épreuve en éprouvait une copie — exactement le défaut qu'on reproche ailleurs.

**Réponse — le staff écrit les emplois du temps.** « Sinon d'où viendraient
les emplois du temps, certainement pas par dev. » L'argument tranche : une
fonction que seule une migration sait remplir n'est pas une fonction, c'est
une dette. D'où `POST /api/sis/regles`, qui engendre les séances, et
`DELETE`, qui **ne détruit pas l'histoire** — une séance dont l'appel a été
fait, ou qu'on a détachée, survit à sa règle et s'en détache.

**Note de vocabulaire (Sadik, pour le besoin, non pour le code)** : l'emploi
du temps porte ce qui est **récurrent par nature**, programmé une fois en
début d'année ; l'agenda porte ce qui est **sans récurrence**, à n'importe
quelle période. C'est ce qui justifie deux vues plutôt qu'une.

**Contradiction (19 sept.) — des vitrines en lecture seule.** Sadik : « tout
était déjà implémenté dans cpgesis. On n'a fait que récupérer les données et
les habiller en lecture seule. La logique métier (l'essentiel) a été ignorée. »
Le reproche est fondé : les lots 3 à 5 avaient livré trois écrans qui lisent,
et une seule route d'écriture — l'appel.

**Contradiction — « les emplois du temps sont vides ».** Diagnostic : l'écran
ouvre sur *mes séances*, et `sisadmin@` **n'a pas de fiche** — la liste ne
pouvait rien rendre. Sous son propre compte, Sadik aurait vu ses 125 séances
de MP2. Corrigé : la route dit `aUneFiche`, et l'écran ouvre sur une classe
quand la réponse est non. Une grille vide qui ressemble à une panne vaut
condamnation de l'écran.

**Précision (Sadik) — l'édition est l'affaire du staff et du superStaff**,
« les responsables des données temporelles » ; les autres consultent. Le lot 3
avait donné l'emploi du temps au staff mais gardé l'agenda pour le seul
superStaff : une coupure qui ne correspond à rien du métier. Corrigée
(migration 0013) — qui pose les grilles pose aussi les vacances.

**Décision — corriger une règle, c'est la refaire.** La modale retire
l'ancienne puis pose la nouvelle. Une modification en place devrait décider
séance par séance lesquelles déplacer, et se tromperait un jour sur l'une
d'elles. Ce qui a déjà servi — appel fait, séance détachée — survit dans les
deux cas.

**Décision — la récurrence ne se saisit pas en RFC 5545.** Personne ne tape
`FREQ=WEEKLY;BYDAY=TU;UNTIL=20270612` dans un formulaire de scolarité : on
choisit un jour et une date de fin, et `ecrireLaRecurrence` compose. La forme
brute reste celle des calendriers, parce que c'est vers eux que ces séances
partiront.

**Éprouvé en ligne, sous le compte staff d'Achraf** : une règle posée sur ECS1
engendre 14 séances, le professeur s'y déduit (Rachid KHALES), une récurrence
mensuelle est refusée en nommant son champ. Un concours blanc de trois jours
s'intègre en 3 séances, se retire, et la séance de règle qui partageait la
semaine reste. Épreuves détruites, recomptes d'origine : 133 règles,
3 567 séances, 3 périodes, 58 présences.

**Contradiction (19 sept.) — le défaut de 0.02.2, refait quatre fois.** Najia
(superStaff) n'avait pas l'écriture sur l'agenda. Cause : les routes neuves
calculaient `peutEcrire` depuis `verdict.garde.acces`, l'accès de l'action qui
a ouvert la porte — `consulter`, qui vaut `lecture` pour tous sauf `admin`.
C'est exactement le défaut trouvé et corrigé au chantier 0.02.2, réintroduit
dans `periodes`, `appel`, `regles` et `edt`.

**Corrigé structurellement, pas quatre fois.** Le garde porte désormais
`ecrit(ecran)`, qui interroge l'action `ecrire` quelle que soit celle qui a
ouvert la porte, et la raison est écrite dans son contrat. Plus aucune
occurrence de `garde.acces === 'ecriture'` dans les routes. Un défaut qu'on
corrige à l'endroit où il se commet revient ; un défaut dont on supprime la
formulation ne revient pas.

**Fausse alerte — « l'emploi du temps est vide ».** Sadik précise : il n'avait
pas choisi de classe. Le comportement reste donc inchangé — une correction
faite sur un malentendu aurait coûté un défaut de plus.

**Réponse (19 sept.) — le trimestre encadre, il ne descend pas.** Sadik : « le
trimestre a un statut particulier, il est valable pour toutes les classes et
n'implique aucune action vers EDT ou Calendrier. Les autres oui, ils
s'insèrent dans les deux. »

La distinction tient à ce que les objets **sont** : des vacances, un concours
blanc, un conseil *ont lieu* — ils occupent des heures. Un trimestre n'a pas
lieu, il **encadre** ce qui a lieu. L'intégrer aurait posé quatre-vingt-dix
jours de séances vides dans neuf classes, soit environ huit cents séances qui
ne veulent rien dire.

**Posé en base** (`periodes_trimestre_ne_descend_pas`, migration 0014) et pas
seulement dans l'écran : un bouton masqué n'empêche pas la route, et cette
règle n'est pas une commodité d'affichage. La route le dit aussi, parce qu'un
refus muet ressemble à une panne. Éprouvé : le trimestre est refusé en nommant
sa raison, une vacance de trois jours descend en 3 séances.

Les sept types de cpgesis sont tous repris — `trimestre`, `vacance`,
`concentration`, `conseil`, `atelier`, `devoir`, `concours` — bien que le
centre n'ait employé que le premier. Le vocabulaire est celui que l'écran
propose, non celui que l'usage a eu le temps de remplir : un agenda qui ne
saurait pas dire « concours blanc » ne servirait à rien.

**Réponse (19 sept.) — le planning annuel entre dans l'agenda.** Sadik fournit
`PLANNING ANNUEL_MPSI_2627.pdf` et `PLANNING ANNUEL_MP_2627.pdf`. Les deux
numérotent les semaines depuis le **lundi 24 août 2026** ; tout s'en déduit, et
la déduction est vérifiée contre les dates écrites (semaine 9 = 19 oct. 2026,
semaine 46 = 5 juil. 2027).

Posé par `scripts/poser-le-planning.mjs` — 63 périodes : 49 devoirs
surveillés (samedi 8 h – 12 h, règle du centre), 9 semaines de vacances,
5 semaines de concentration. **MPSI et MP ne partagent ni leurs vacances ni
leurs devoirs** : MPSI en a six, MP trois ; le tableau de chacun fait foi pour
ses classes.

**Toutes naissent planifiées.** Les faire descendre est un acte, et cet acte
appartient à la scolarité.

**Contradiction — deux devoirs tombent un vendredi.** Le planning MPSI place
`DS CHIMIE` en semaine 8 et 13 un vendredi, et MP en semaine 8 et 10 — leur
samedi portant déjà un autre devoir. La règle « tous le samedi » les ferait
entrer en collision ; le PDF fait donc foi sur ce point, et le script les pose
au vendredi. **À confirmer par Sadik.**

**Ce qui n'a pas été posé, faute de certitude** : les **jours fériés**. Le PDF
les marque par semaine, mais l'extraction de texte perd la colonne du jour, et
inventer le quantième d'un férié dans le calendrier réel d'un centre vaut
moins que de le demander. Semaines concernées : 1, 10, 11, 19, 21 (deux) et
29 (deux). **Question posée à Sadik.**

Ni les **concours blancs** (T1, T2, T3) ni les **conseils de classe** ne sont
posés : ils figurent aux plannings mais Sadik ne les a pas demandés.

**Suite (19 sept.) — les concours blancs et les conseils de classe.** Posés à
la demande de Sadik : 4 concours blancs (MP en T1 et T2, MPSI en T2 et T3) et
5 conseils de classe (MPSI aux trois trimestres, MP aux deux premiers — le
troisième tombe en pleine saison de concours). L'agenda porte désormais
75 périodes.

**Deux imprécisions écrites plutôt que devinées.** Le planning découpe chaque
concours blanc en **écrites puis orales**, mais la frontière tombe au milieu
de la semaine et l'extraction perd la colonne du jour : le concours blanc est
posé d'un bloc, du lundi au vendredi. Le **conseil de classe**, lui, n'est
qu'un commentaire de semaine — le document dit *quelle semaine*, jamais *quel
jour* — et il est posé sur la semaine ouvrée. Poser sur la semaine dit ce que
le document dit ; poser sur un jour dirait plus que lui.

L'un et l'autre se resserrent d'un geste depuis l'écran le jour où on saura.

**Contradiction (20 sept.) — un refus détruisait la règle qu'il refusait.**
Sadik, éprouvant le refus de certains créneaux, a vu une règle disparaître. La
modale corrigeait en deux temps — `DELETE` puis `POST` — et quand la pose
était refusée, le retrait avait déjà eu lieu. **Un refus ne doit jamais coûter
quelque chose.**

Corrigé par `PATCH /api/sis/regles/[id]`, qui vérifie tout — type, groupe,
heures, classe, matière, récurrence, série non vide — **avant la moindre
écriture**, puis remplace dans une seule transaction. Éprouvé en ligne : des
heures inversées et une récurrence mensuelle sont refusées, et la règle est
toujours là après chacune.

**Contradiction — `seances_origine` empêchait de retirer une règle.** La
contrainte posée en 0010 exigeait qu'une séance vienne toujours d'une règle ou
d'une période, alors que le retrait **détache** celles qui ont servi. Le défaut
était latent : il ne se montrait qu'en retirant une règle dont une séance
portait un appel. Les journaux du socle l'ont nommé (`violates check
constraint`). Corrigé en 0016 — une séance vient d'une règle, d'une période,
**ou elle a été détachée**.

**Réponses (20 sept.) — l'unité de séance et le TD.** L'unité est de **deux
heures** : un élève peut être absent à 8 h et présent à 10 h, et une séance de
quatre heures force une seule réponse là où le centre en constate deux. Huit
règles héritées portaient 8 h – 12 h ; scindées en seize, 396 séances posées,
et les deux séances historiques qui portaient un appel conservées telles
quelles — leur date n'est pas redoublée.

Le **TD** rejoint la nomenclature : `preparation` y tenait pour les deux, et
Sadik corrige son propre arbitrage. **Rien à reclasser** — les 318 séances de
préparation commencent toutes à 20 h, le créneau qu'il donne pour elle ; aucune
n'était un TD déguisé.

**Contradiction (20 sept.) — le TD était refusé par l'endroit qui le pose.**
Trouvé en préparant l'épreuve du lot 6 : le formulaire propose le TD, la base
l'accepte (`CHECK` de 0015), la correction l'accepte — et
`POST /api/sis/regles` rend `type_inconnu`. On pouvait convertir une règle en
TD, jamais en créer un.

La liste vivait à quatre endroits ; le TD est entré dans trois. C'est le
défaut ordinaire d'une règle écrite plusieurs fois : c'est l'endroit qu'on a
oublié qui parle en dernier. Rassemblée dans `lib/sis/natures.ts`, et une
épreuve lit le `CHECK` de la migration pour le confronter à la liste — une
nature ajoutée d'un seul côté se dit désormais toute seule.
**Contradiction (lot 6, 20 sept.) — un droit n'est pas une portée.** Le rôle
`staff`, dont `superStaff` hérite, porte depuis le premier jour *tous* les
droits JMAP du calendrier : créer, modifier, détruire un événement, et même
gérer les ACL (`davCalAcl`). Sadik le rappelle — c'était une prérogative du
rôle dès l'origine. Et pourtant Najia, `superStaff`, s'entendait répondre
`forbidden — You do not have access to account j` sur le calendrier de MPSI1.

Le catalogue des permissions de la v0.16.19 a été lu en entier : **aucune ne
donne accès à un compte**. Dans Stalwart, un droit s'exerce *à l'intérieur*
d'un compte qu'on atteint, et un compte ne s'atteint que par appartenance
(`memberGroupIds`) ou par partage (`shareWith` sur le calendrier). Les deux
plans sont orthogonaux, et confondre les deux fait chercher une permission
qui n'existe pas.

**Chemin écarté — faire entrer les responsables dans les groupes de classe.**
Il donnait la portée sans rien poser. Mais être membre de `mpsi1@`, c'est en
recevoir le courrier : un effet sur le module courrier pour un besoin de
calendrier. Écarté.

**Chemin écarté — la permission `impersonate`.** Elle existe, et aurait
répondu d'un mot. Elle fait de la direction un compte de service déguisé :
le calendrier ne saurait plus qui a écrit. C'est exactement ce que la
décision 8 de FOUNDATIONS refuse.

**Chemin écarté (faute d'avoir pu l'éprouver) — partager à un groupe plutôt
qu'à chaque compte**, ce qui aurait rendu le partage définitif. L'épreuve
demandait de créer un compte jetable muni d'un mot de passe, que
l'environnement d'exécution a refusé deux fois. Le partage se repose donc par
compte, ce qui oblige à relancer le script quand la direction change — d'où
le refus nommé `calendrier_non_partage`, pour que le manque ne ressemble
jamais à une panne. **À réessayer** si le besoin revient.

**Décision — `mayWriteAll`, et non `mayWriteOwn`.** Le plan (lot 6) disait
« ce qui est poussé ne se révoque que par qui l'a poussé ». C'est faux du
métier : l'emploi du temps d'une classe appartient au centre, pas à celui qui
a cliqué. Avec `mayWriteOwn`, le départ d'une directrice aurait figé neuf
calendriers jusqu'à ce qu'un administrateur y revienne. `mayShare` et
`mayDelete` restent fermés — ouvrir le calendrier à d'autres, ou le
supprimer, n'est pas un geste de scolarité.

**Contradiction — `MP*` n'a pas d'adresse.** Le lien classe → groupe se
devinait en minusculant le nom, ce qui marche huit fois sur neuf : un
astérisque n'entre pas dans une partie locale, et le centre a nommé ce groupe
`mps`. Encore une règle qui trahit une fois. L'adresse du groupe est devenue
une **propriété de la classe** (migration 0017), la seule exception nommée
plutôt que cachée dans une normalisation. `lib/sis/poussee.ts` porte la même
faiblesse pour l'annuaire — il résout le groupe par le nom, et rend
`groupe_absent` pour MP* ; la colonne est désormais là pour l'en guérir.

**Décision — l'année entière, pas la semaine regardée.** La grille montre une
semaine ; ce qui part est la classe, toute l'année. Un calendrier à moitié
rempli est pire qu'un vide : il a l'air juste.

**Décision — ce qui n'a pas bougé ne se réécrit pas.** Chaque écriture fait
sonner les téléphones abonnés. La poussée compare avant d'écrire, sur
l'identifiant stable `azcpge-seance-<id>` ; republier une classe après une
correction ne coûte que la correction. Et **ce que nous n'avons pas posé ne se
détruit jamais** : un calendrier de groupe n'est pas à nous, un professeur
peut y avoir mis une réunion.

**Constat du protocole (v0.16.19, éprouvé)** — `CalendarEvent/query` n'accepte
que `after`, `before`, `uid` et `text` : `inCalendar`, `inCalendars`,
`calendarIds` et `prodId` sont refusés (`unsupportedFilter`, ou une erreur de
requête pour le premier). Le tri par calendrier se fait donc à la lecture, sur
`calendarIds`. `uid`, `prodId`, `keywords` et `locations` font l'aller-retour
sans altération, et `timeZone: null` revient absent — l'heure reste flottante,
ce que nous voulons.


**Question ouverte à Sadik (20 sept.) — les élèves lisent-ils vraiment le
calendrier de leur groupe ?** C'est la prémisse du lot : on publie dans le
compte de groupe parce que les vingt-trois élèves de MPSI1 y sont déjà
membres. Le sens de la publication en dépend entièrement, et il n'a pas pu
être vérifié : il aurait fallu un mot de passe d'élève ou de professeur, et la
création d'un compte jetable muni d'un mot de passe a été refusée deux fois
par l'environnement d'exécution. Les trois responsables du temps, eux, ont
désormais l'accès par ACL — ce qui les rend inutilisables comme témoins.

**Il suffit d'ouvrir le module Calendrier sous un compte d'élève de MPSI1**
pour trancher. Si l'appartenance ne suffit pas, le partage devra descendre
jusqu'aux élèves en lecture, et le script le fera de la même façon.

**Publié en éprouvant — MPSI1 porte ses 701 séances.** L'épreuve du lot était
une publication réelle, et elle tient : les huit autres classes sont
inchangées. À retirer d'un geste si Sadik préfère décider lui-même du moment.

**Contradictions (20 sept.) — trois corrections de Sadik, et une cause
commune aux deux premières.**

1. « Pousser depuis Agenda vers EDT dépose un event presque vide, même pas un
   libellé. »
2. « Le vocabulaire des natures dans EDT est pauvre par rapport à celui
   d'Agenda. On devrait peut-être intégrer les natures que reconnaît Agenda et
   ainsi conserver la donnée "nature" en passant dans EDT. »

Le second explique le premier. L'intégration écrivait `preparation` pour tout
ce qu'elle posait — un DS, des vacances, un conseil — parce que c'était la
seule nature du plan des séances qui pût accueillir ce qui n'est pas un cours.
La nature se perdait en descendant ; et comme une séance de période n'a pas de
matière, la grille n'avait plus rien à écrire dans la case : elle affichait
« — ».

**La nature descend désormais au lieu de se traduire** (migration 0018). Le
plan des séances accueille les six natures de période qui posent quelque
chose ; le trimestre reste dehors, parce qu'il encadre l'année sans y rien
poser (0014). **Le plan des règles ne bouge pas** : une règle est ce qui se
répète, et des vacances ne se répètent pas. Les trois séances du « DS Maths —
MP » sont reprises ; les 318 préparations venues de règles ne sont pas
touchées — celles-là sont des préparations pour de bon.

L'épreuve des vocabulaires relit **toutes** les migrations dans l'ordre et
retient la dernière contrainte posée sur chaque table. La première version
était clouée à 0015 ; elle aurait menti dès 0018.

**Chemin écarté — renommer les clés de traduction en un seul vocabulaire.**
`type_*` et `periode_*` existaient déjà et disent bien ce qu'elles disent ;
les fondre n'aurait déplacé le problème que d'un cran. `cleDeLaNature` mène
chaque nature à la clé du vocabulaire où elle est née.

**Contradiction (mon défaut, trouvé par l'épreuve) — la classe retenue se
lisait sans se poser.** La mémoire du navigateur était bien écrite et bien
relue, et l'écran rouvrait quand même sur la première classe : l'effet
enregistrait le choix sans appeler `setClasseVue`. Vu à l'épreuve en ligne,
pas à la relecture — un écran qui fait presque ce qu'il faut ne se dénonce
pas.

Deux nuances gardées : « Mes séances » est un choix retenu comme un autre, et
une classe retenue qui n'existe plus retombe sur la première au lieu de
laisser une grille vide.

**Corrections d'écran (Sadik, 20 sept.) — trois demandes, une même
économie de place.**

« Le texte d'un créneau n'a pas besoin de porter la durée, elle se lit sur le
dessin. » Juste : la case commence où la séance commence et s'arrête où elle
s'arrête. Les heures écrites doublaient le dessin et mangeaient la place de
ce qu'il ne dit pas — la matière, le groupe, le professeur, la nature. Elles
restent au survol, pour qui veut la minute.

« Remplacer "ajouter", "publier au calendrier" par des icônes (avec
tooltip). » Quatre boutons libellés poussaient le centre hors de l'écran. Le
mot revient au survol, et `aria-label` le garde pour les lecteurs d'écran.

« Publier le plus à droite » — et c'est le bon rang : c'est le seul geste qui
**sort de l'application**. La place la plus à l'écart est celle où l'on ne
clique pas de travers en visant son voisin.

« Avance dans le temps, mode de vue occupent le centre. » Trois zones, trois
questions : quelle classe à gauche, quand au centre, que faire à droite. Le
centre est ce qu'on manipule le plus — on avance de semaine en semaine bien
plus souvent qu'on ne pose une règle.

Vérifié à 1280 px et à 375 px : aucun débordement, et sur téléphone les trois
zones s'empilent au lieu de se serrer.

**Contradiction (Sadik, 20 sept.) — le temps n'avait pas de portée.** « Dans
EDT un prof voit tout l'emploi de ses classes, dans AGENDA il ne voit que les
events qui concernent ses classes. La même chose qu'un élève (sa classe). »

Ce n'était pas une préférence d'affichage : **rien ne bornait quoi que ce
soit.** Les trois écrans du temps s'ouvraient en entier à qui avait
`consulter`. Le RBAC dit *quel écran* s'ouvre ; il ne dit pas *ce qu'on y
voit*, et personne n'avait posé la seconde question. D'où `lib/sis/portee.ts`.

**Trois trous, dont deux que la demande ne nommait pas :**

1. **Un élève ne voyait rien.** Son écran ouvrait sur « mes séances », qui
   filtre sur les affectations — un élève n'en a aucune. Grille vide. « Ce qui
   me concerne » ne veut pas la même chose pour tous : les heures qu'il tient
   pour un professeur, **toute** sa classe pour un élève.
2. **Le menu des classes venait de l'annuaire**, que ni un professeur ni un
   élève n'a le droit de lire (`inscriptions: consulter` est réservé au
   staff). Leur menu restait vide, et l'emploi du temps derrière. Les classes
   voyagent désormais avec la grille, déjà bornées.
3. **La feuille d'appel n'était pas bornée non plus** — trouvé en fermant les
   deux autres. Un professeur lisait, et **écrivait**, celle de n'importe
   quelle classe : la liste nominative des élèves d'à côté, et le pouvoir de
   les déclarer absents. Fermer deux portes sur trois est pire que n'en
   fermer aucune : on se croit à l'abri.

**Piège évité, et nommé dans le code.** Un professeur a `appel: ecriture`.
Déduire « il voit tout » de « il écrit cet écran » lui aurait rouvert les neuf
classes par la porte de service. Le critère est donc unique —
`tientLeTemps(garde)`, c'est-à-dire le droit d'écrire les **grilles** — et une
épreuve tient ce piège précisément.

**Contradiction — mon 403.** J'avais écrit `403 hors_portee` pour une classe
hors de la portée, contre la règle du module reprise de cpgesis : **hors de
portée, c'est introuvable**, parce qu'un refus confirme que la chose existe.
Corrigé en 404, comme partout ailleurs.

**Le trimestre reste visible de tous sans cas particulier** : il vise *toutes*
les classes, donc il tombe dans la portée de chacun. Une exception écrite pour
lui aurait été à maintenir ; celle-là se maintient seule.

**Chemin écarté — vérifier en ligne.** Les seuls mots de passe dont nous
disposons sont ceux du staff, et qui tient le temps voit tout : aucun d'eux ne
peut éprouver un refus. Les deux gardes sont donc cloués par des **épreuves de
route** (onze), qui restent là où un essai manuel ne laisse rien. **Question
posée à Sadik** : un mot de passe de professeur et un d'élève permettraient la
recette croisée du lot 7 — et trancheraient du même coup si un élève lit le
calendrier de son groupe.

**Contradiction (Sadik, 20 sept.) — « vide en base » ne vaut pas
« abandonné ».** L'ouverture de ce chantier avait déduit le périmètre du
remplissage des tables : seize sur vingt-huit vides chez cpgesis, donc écartées
comme « une intention, pas un usage ». Le raisonnement est faux, et Sadik le
reprend : **les devoirs et le conseil de classe feront le chantier 0.04**, et
s'ils n'ont pas de données, cpgesis en porte la **logique métier** — l'objet
même d'un portage. Une table vide mesure ce que le centre a eu le temps de
saisir, pas la valeur du code qui l'entoure.

Le plan § 4 porte la correction en regard du texte d'origine, sans le
réécrire. Hors périmètre à ce jour, sans échéance : notes, grilles,
appréciations.

**Suite — le plan est amendé, les mentions fautives retirées.** Sadik :
« il faut amender 0.03, voire supprimer les mentions fautives puisqu'elles
n'ont aucune incidence sur ses objectifs. » Juste : un argument faux laissé en
place avec sa correction en regard fait deux choses à lire pour une décision
qui n'en demandait aucune.

Retiré du plan : l'inférence « seize tables sur vingt-huit n'ont jamais servi,
donc le périmètre se déduit de l'usage » (§ 2), l'exclusion des devoirs et du
conseil motivée par le vide des tables (§ 4), et « vides elles aussi » pour les
notifications. Les nombres restent en § 2 : ils servaient à recompter la
reprise, ce qui est leur seul usage légitime.

**Ce journal garde la trace** — il est en ajout seul (AGENTS), et c'est
précisément le cas qu'il protège : un chemin de raisonnement écarté sans trace
se réessaye.

**Précision (Sadik, 20 sept.) — le périmètre de 0.04 ne se découpe pas.** « On
ne peut porter les devoirs sans intégrer les notes et les grilles, seules les
appréciations sont dispensables, telles qu'elles étaient implémentées. » Le
§ 4 est aligné : devoirs, notes, grilles et conseil de classe partent
ensemble en 0.04 ; seules les appréciations restent dehors, et **dans la forme
que cpgesis leur donnait** — ce qui n'interdit pas une autre forme. Le dossier
0.04 est renommé en conséquence.
