# Journal — 0.03.8, le calendrier de chacun

## 29 oct. 2026 — l'ouverture

**Question → réponse (Sadik)** : le porteur de l'emploi du temps de
chacun : « Rétablir diffuseur@ ». Le contenu : « j'aimerais continuer à
voir mon emploi du temps (il est correct et apparemment il prend en compte
les changements ponctuels introduits récemment) ; il s'y ajoute mes colles
selon le même principe ; la nouvelle méthode centralisée de calcul du
temps doit rester et c'est l'ancien système de diffuseur@ qui doit s'y
adapter. » Et : « Il suffit d'adopter un point de vue externe : que doit
voir un membre dans son calendrier. »

**Contradiction — « il prend en compte les changements ponctuels ».**
Relevé du 29 oct. : les 126 événements de « Emploi du temps — Sadik
BOUJAIDA » portent tous `updated` au 15 sept. 2026, 20:46 ; aucun n'a été
réécrit depuis, et aucun compte ne peut plus y écrire. S'il paraît juste,
c'est que l'emploi du temps de septembre et le calcul d'aujourd'hui
coïncident pour lui : un changement ponctuel n'y arriverait pas. À
vérifier avec Sadik sur un changement précis.

**Contradiction — 0.03.7 a cru `diffuseur@` un vestige.** Le plan de 0.03
l'écartait (« chacun publie en son nom ») ; son emploi du temps des
professeurs n'a jamais été repris, et reste le seul que voient les
professeurs.

**Question → réponse (Sadik)** : « Je retire. Effectivement le calendrier
ne montre pas les changements de programmation du 26 oct. » La
contradiction relevée plus haut est confirmée. Et : « la clause des
FOUNDATIONS n'a apparemment pas empêché diffuseur@ de continuer de
vivre » — le besoin métier l'emporte sur la règle posée d'avance (0.02.6,
0.04) ; le plan ne fait plus de FOUNDATIONS un préalable (§ 3.4).

**Question → réponse (Sadik)** : « 1. Les élèves aussi profitent du
système. Leurs colles bougent et c'est contre-intuitif de leur montrer des
séances de colles figées qui ne les concernent pas. 2. La direction et la
scolarité n'ont pas d'emploi du temps dynamique, ils travaillent aux
heures de bureau. Le calendrier ne doit pas montrer leurs charges (qui
sont prévisibles), il doit leur permettre de contrôler le déroulement des
cours dans l'établissement. Ils doivent voir tous les calendriers. Pour
les colles ils voient les créneaux (horaires et profs). S'ils peuvent
sélectionner une classe en particulier depuis la sidebar, ce sera
parfait. 3. Les calendriers de classe seraient le moyen de permettre aux
staff de sélectionner une classe. 4. Idée intéressante mais non
prioritaire. L'information étant disponible ailleurs. »

**Chemin écarté — un emploi du temps par élève.** L'agent allait en tirer
un calendrier par personne, et déplacer les calendriers de classe chez
`diffuseur@`. Sadik l'arrête : « On maintient ce qui est récurrent dans les
calendriers des classes, et on traite à part les événements dynamiques.
Leurs données sont agrégées ensuite dans le calendrier. Maintenir un
emploi du temps par élève impliquera un travail conséquent à chaque
changement de programme. Appelle ça un patch ou un diff si tu veux. »
Modèle au plan, § 5.

**Question → réponse (Sadik)** : « 1. Un OK hésitant pour les groupes de
colles car les simulations se font élève par élève mais leur fréquence est
moins dense. 2. Découper, un prof peut coller dans d'autres classes que la
sienne. 3. OK. » Au plan (§ 5) : un correctif par groupe de colle et de
TP, les simulations par élève ; pour le professeur, une base (ses cours)
et un correctif (ses colles, toutes classes) ; la scolarité et la
direction lisent tout.

## 30 oct. 2026 — lot 1

**Contradiction — l'ordre de *Ma semaine* tenait au hasard.** La référence
(42 personnes, 8 semaines, `scripts/az/ma-semaine-reference.ts`) et le
calcul par la source commune diffèrent sur 9 semaines sur 336, toutes par
l'ordre de séances à la même heure : les mêmes séances, rangées autrement.
Cet ordre suivait celui que la base rendait, sans garantie. Il est
désormais fixé : l'heure, la classe, la matière, le groupe.

## 30 oct. 2026 — lot 2

**`diffuseur@` rétabli.** Stalwart ne laissait au compte que le rôle
`User`, sans écriture de calendrier. Un rôle `diffuseur` (id `o`) étend
`User` des six permissions `jmapCalendar{Create,Update,Destroy}` et
`jmapCalendarEvent{Create,Update,Destroy}`, et lui est attribué. La copie
des rôles de la nuit ne le touche pas : `diffuseur@` n'est pas dans
l'identité du socle, et la copie saute ces comptes. Éprouvé au nom de
`diffuseur@`, par un jeton que le socle signe : sa session s'ouvre, ses 62
calendriers se lisent ; un calendrier d'essai créé, partagé en lecture à
`recette.scolarite@`, un événement posé, puis le calendrier retiré avec
ses événements. FOUNDATIONS dit l'exception (« Les machines agissent au
nom d'un compte du centre »).

## 30 oct. 2026 — lot 3

**Contradiction — une même colle dans deux calendriers d'un seul compte.**
Le correctif d'un groupe et celui de son colleur vivent tous deux chez
`diffuseur@`, avec des titres différents : les identifiants d'événement
(`azcpge-seance-<id>`) se seraient heurtés. Ils portent désormais la
marque de leur calendrier. Et `diffuseur@` porte des milliers
d'événements : la synchronisation y lit le seul calendrier visé
(`inCalendars`), au lieu du compte entier.

**Contradiction — le filtre par calendrier s'appelle `inCalendar`.** Le
brouillon JMAP des calendriers dit `inCalendars` (une liste) ; Stalwart
v0.16.24 le refuse (« inCalendars ») et accepte `inCalendar` (un seul
identifiant). Éprouvé en lecture au nom de `diffuseur@` : 125 événements
pour l'emploi du temps de Sadik, 354 pour un calendrier de classe, 3 567
pour le compte entier.

## 30 oct. 2026 — lot 4

**Contradiction — l'emploi du temps de septembre et celui d'aujourd'hui.**
Chez Sadik, semaine du 26 oct. : l'ancien montrait le cours du lundi 14 h,
le nouveau le DS du lundi 8 h, le cours ajouté du mardi 10 h, l'encadrement
TIPE du mercredi (MP2 et MP*), les préparations. L'ancien comptait 125
séances, toutes des cours ; le nouveau 206 séances et 144 colles. Les 33
professeurs et colleurs publiés.

**Question à Sadik — retirer les calendriers de septembre.** Les 61
calendriers figés de `diffuseur@` (42 « Emploi du temps — … », 18
« Travaux pratiques — … », « Centre », vide) doublent désormais les
nouveaux. Leur suppression a été refusée par le contrôle des permissions
de l'agent (une destruction) : la décision revient à Sadik.

**Question → réponse (Sadik)** : « Tu peux supprimer maintenant les anciens
emplois du temps encore retenus chez diffuseur (ceux intitulés "Emploi du
temps — NOM"). » Les 33 calendriers figés au nom d'un professeur sont
retirés avec leurs événements ; recompté : aucun ne reste. Restent, faute
d'accord : les 9 « Emploi du temps — <classe> », les 18 « Travaux pratiques
— … » et « Centre », vide — encore vus par les élèves, en doublon de leurs
cours.

## 30 oct. 2026

**Question → réponse (Sadik)** : retirer les calendriers de classe et de TP
de septembre — « Oui, mais assure-toi qu'ils sont bien des doublons ».
Vérifié événement par événement contre la base SIS, par l'identifiant de
séance que porte l'uid (`seance:<id>`), ou, pour une séance recréée par
le recalcul, par la classe, l'heure et la matière : chaque événement est
soit une séance présente à la même heure, soit un créneau que la base ne
programme plus — les semaines du 23 au 27 nov. et du 1ᵉʳ au 5 mars (aucune
séance, toutes classes), la reprogrammation du 26 oct. en MP2, trois
créneaux hebdomadaires sortis de l'emploi du temps de MPSI3. Aucun
événement n'appartenait à un second calendrier. Rien n'y manquait donc à
la base : les 27 calendriers et « Centre », vide, sont retirés ; recompté.
Reste chez `diffuseur@`, hors calendriers à clé, « Calendrier — Diffusion
des calendriers », vide, hors de la demande.
