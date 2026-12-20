# Journal — 0.22.23

## 16 déc. 2026

**Question → réponse (Sadik) — par élève, ou par groupe ?** Trois voies
présentées : des groupes neufs pour le T2 dans le modèle d'aujourd'hui ; des
appartenances datées ; la séance qui porte ses élèves. Réponse : la
troisième, avec un colloscope par trimestre. Elle reprend la refonte
écartée le 10 nov. (0.22.16), rouverte par Sadik.

**Chemin écarté — dater les appartenances aux groupes.** Chaque lecture
aurait dû chercher le groupe au jour de la colle, et la contrainte de
partition (un élève, une cohorte par série) se serait faite par intervalle :
autant de code touché que la séance qui porte ses élèves, en plus fragile.

**Contradiction — « les évaluations survivent » à un ré-import.** Le
commentaire d'`ecrireColloscope` l'affirme ; elles restent en base, mais le
relevé les retrouve par `seances.creneau_colle_id`, que la suppression des
créneaux vide. D'où le lot 3, avant tout import d'un colloscope du T2.

**Question → réponse (Sadik) — la semaine du 14 déc.** « Que l'ancienne
programmation disparaisse complètement pour laisser place à la nouvelle
[…] le programme de cette semaine risque de devenir celui du trimestre. »
D'où le lot 3 avant le lot 4 : le colloscope du T2 part du 14 déc., d'une
colonne ; ce que la semaine portait en rattrapages et en annulations du T1
y passe.

**Chemin écarté — dater les lignes du colloscope plutôt que le
colloscope.** Un seul colloscope par classe, des lignes du T1 et du T2 côte
à côte : le nombre de colonnes et le départ de la rotation sont du
colloscope, pas de la ligne ; une rotation du T2 d'une autre longueur
n'aurait pas tenu.

**Contradiction — les bornes du colloscope des niveaux finissent le
19 déc.** (6 sept. → 19 déc., pour tous les niveaux) : le T2 n'a qu'une
semaine tant que la direction ne les prolonge pas. Le trimestre de l'Agenda
(« Deuxième trimestre ») commence, lui, le 6 déc.

## 17 déc. 2026

**Contradiction — la passation de la direction (17 déc.) et la base.** La
semaine de référence (`Semaine_S01_14-12-2026_reference.xlsx`) porte les
mêmes 216 séances que le planning du 16 déc., les mêmes groupes G et L des
MP, les mêmes candidats aux simulations, les mêmes groupes de MPSI. Les
groupes des **ECS** diffèrent : en ECS1, BELOUARRAT, BENBRAHIM et HORMA
changent de groupe, MAZOUZI et ZAHRAOUI n'ont aucune colle (« G4 est
vide ») ; en ECS2, AZIZ, EL BOURAKKADI, FRITI et GOURDI changent de groupe.
La série des ECS se corrige avant que la semaine ne passe au T2 : la séance
prend ses élèves dans le groupe.

**Contradiction — la semaine de concentration du 22 févr.** La passation la
compte comme une semaine de colles (« programme normal ») ; l'Agenda la
range parmi ce qui interrompt les colles.

**Question à Sadik — les semaines S02 à S11 des MP.** Elles ne suivent
aucune rotation : chacune est calculée à part (créneau par créneau, colle
ou simulation selon la semaine, compléments). La passation renvoie à
`BDD_Colloscope_T2.xlsx`, déjà calculé et validé, à importer tel quel.
Le demander à la direction plutôt que de le recalculer.

**Réponses (Sadik, 17 déc.).** Les semaines suivantes se déduisent de
celle en cours, sans `BDD_Colloscope_T2.xlsx`. La concentration n'occupe
plus que le jeudi au samedi : lundi à mercredi suivent l'emploi du temps
(la période du 22 févr. se ramène au 25-27 févr., comme celle du 19 nov.).
Les élèves d'ECS1 sans colle : la question est posée à la direction, et ne
retient pas l'intégration — ils vont au G4, que la rotation ne nomme pas ;
le nommer dans la quatrième colonne suffira à les faire coller.

**Contradiction — le vendredi 18 déc., 16 h-18 h, en ECS.** Le planning de
la direction y garde les deux colles d'HGG de M. DKHISSI (ECS1 16 h,
ECS2 17 h, salles rectifiées) ; l'Agenda y pose le DS d'arabe des ECS1 et
ECS2, qui remplace les colles. La colle d'ECS1 a sa séance (posée en
rattrapage le 16 déc.), celle d'ECS2 n'en a pas. Le colloscope du T2 ne
s'est intégré qu'à partir du 21 déc. pour ne rien trancher : à la
direction de dire lequel tient.

**Question → réponse (Sadik, 17 déc.) — ZOUINE (MP1), exclu de toute
programmation par la passation.** Il est en congé maladie de longue durée :
il reste hors des groupes et des simulations du T2.

## 20 déc. 2026

**Question à Sadik — les oraux du 22 au 24 déc.** (planning « corrigé
v4 » du 20 déc.). 350 passages individuels, 175 élèves (88 MP, 87 MPSI),
un oral de mathématiques et un de physique chacun, devant **douze
examinateurs dont aucun n'est dans la base**. Une séance de colle ou de
simulation nomme son colleur, qui doit être une personne du centre : rien
ne s'écrit tant qu'on ne sait pas s'il faut les créer, et sous quelle
adresse. Le planning ne porte pas de salle, et ZOUINE (exclu le 17 déc.) y
figure.

**Contradiction — les classes du planning.** 18 passages placent l'élève
dans une autre classe que la base (14 en MP1 au lieu de MP*, 4 en MP2 au
lieu de MP1) : la base fait foi, l'élève se reconnaît à son nom.

**Réponse (Sadik, 20 déc.) — les oraux du 22 au 24 déc. ne sont pas des
colles.** C'est l'intervention des anciens élèves du centre auprès des
élèves de l'année : une activité à poser en marge du système de colles,
plus tard. La question des examinateurs tombe ; rien n'avait été écrit en
base, et le relevé du planning est retiré de `scripts/az`.

**Contradiction — le planning du 21 déc. et le colloscope du T2 des
MPSI 3.** En physique, le planning de la direction confie G1 à LAZRAK, G3
et G7 à GUEJAR, G5 à TIGHIOUART ; le colloscope du T2 qu'elle a posé les
donne à d'autres colleurs (G7 à TIGHIOUART, G3 à LAZRAK, G1 et G5 à
GUEJAR). Le planning fait foi pour la semaine : les quatre colles du
colloscope sont annulées, et quatre rattrapages les remplacent. Si la
rotation des semaines suivantes est la bonne, c'est le colloscope qu'il
faut corriger.

**Réponses (Sadik, 20 déc.).** Les colles du lundi 12–14 h passent au
samedi, mêmes heures : fait à partir du 28 déc. pour les 14 créneaux des
MPSI et des ECS (`scripts/az/colles-lundi-au-samedi.ts`) ; les semaines
du 14 et du 21 restent à leur place. Le samedi 27 fév., dans la
concentration, ces créneaux perdent la colle que le lundi 22 tenait.
L'amendement des colles des MP n'est pas communiqué à la direction : il
reste en réserve, et les MP suivent les plannings de la semaine que la
direction envoie (`scripts/az/colles-de-la-semaine.ts`). Les TP de chimie
du samedi attendent que la direction dise leur rotation ; les emplois du
temps des ECS ne se posent pas.
