# 0.22.2 — Journal

## 3 oct. 2026 — l'ouverture

**Numérotation.** Sadik demande un chantier d'amendement ; l'agent pose
`0.22.2`, suite imprévue des colles (`0.22`, `0.22.1`), plutôt que la
dizaine des refactorisations couplées (`0.11`…) : le chantier traverse le
SIS et le LMS, mais il amende une fonction, il ne change pas une structure.

**Contradiction — le rapport n'existe qu'en courrier.** Lu le 3 oct. :
`POST /api/lms/colles/rapports` compose et envoie le PDF au clic du
colleur, et `colles_evaluations.rapport_envoye_le` marque l'envoi ; aucune
route ne donne à l'élève un rapport à lire, ni la planche. La clôture
(`colles_clotures`, 0.22 lot 7.1) est distincte de l'envoi.

**Question (plan § 8)** — six points à Sadik : qui choisit la voie ; le
samedi 14 h, geste ou horloge ; la case et le PDF ; demander son rapport
contre la réclamation de 0.23 ; la carte par colle ; les simulations.

**Question → réponse (Sadik), les six points du plan § 8.** La voie se
choisit par le colleur dans ses *Paramètres*, premier réglage du LMS. Fin
de semaine : un geste du colleur, pour toutes ses colles — lui seul
compose et envoie ses PDF. La case retient l'énoncé de l'écran en cours de
semaine ; la fin de semaine publie tout ; le PDF est toujours complet,
impression de la direction comprise. La demande de rapport devient un fil
sous la colle, par le chemin des réclamations (0.23), adressé au colleur ;
KaTeX brut, rendu à l'affichage. Une carte par élève et par colle. Les
simulations suivent les mêmes règles ; leurs particularités, plus tard.
Sans choix du colleur : voie 2 (choix de l'agent).

## 3 oct. 2026 — lot 1

**Contradiction — *Ma fiche* montre déjà les observations du colleur.**
`collesDesEleves` (`lib/sis/colles-suivi.ts`) les porte, et la fiche de
l'élève les met dans le `title` de chaque note, dès que l'évaluation est
entière : avant toute publication. Le plan § 3 en fait une part du rapport,
publiée par le colleur. *Colles* du SIS (lot 1) les retire déjà à la
route ; la fiche s'alignera au lot 4, avec la publication.

## 3 oct. 2026 — lot 4

**Contradiction — une colle se ferme d'elle-même** 24 h après sa fin
(0.22, lot 7.1), sans geste du colleur. Dans la voie de fin de semaine, la
publication ne peut donc pas tenir au seul geste de clôture : une colle
close, explicitement ou par le délai, vaut publication sans énoncé
(`lesRapportsDeLEleve`, `completer`). La ligne `colles_publications` ne
porte que les gestes, et la case.

**Contradiction — l'énoncé déposé vit dans le Drive du centre** (0.21) : à
l'écran, l'élève ne le lit que partagé. Le partage en lecture se pose au
moment où le rapport devient complet (`partagerLesEnonces`), et l'élève le
télécharge par son propre jeton — Stalwart refuse ce qui ne lui est pas
partagé.

**Choix de l'agent — la note reste à la scolarité.** Dans la voie de
l'intention, la note figure au SIS (*Colles*, *Ma fiche*) dès l'évaluation
entière, comme depuis 0.22 ; seul le rapport attend le colleur. Les
observations, elles, quittent *Ma fiche* : elles sont du rapport.

## 3 oct. 2026 — lots 5 à 7

**Contradiction — le fil d'une colle aurait paru chez la scolarité.** Les
listes de réclamations (`lib/sis/reclamations.ts`) et la route par
identifiant ne filtraient que sur la forme `reclamation`. Filtrées
désormais sur les natures de réclamation : la nature `seance_de_colle`
(0100) va au colleur seul.

**Contradiction — le rappel du programme (0.28) ne tourne pas.** Son en-tête
(`scripts/tache-du-socle.sh`) donne la ligne de crontab ; elle n'est pas
dans la crontab d'`ubuntu` (relevé du 3 oct.). Hors de ce chantier :
signalé à Sadik.

**Question — la ligne de crontab du rappel des rapports.** Posée le samedi
3 oct., elle aurait écrit à 14 h à un vrai colleur (3 rapports de la
semaine non complets) qui ne connaît pas encore la nouvelle voie. Attend
Sadik.

**Chemin écarté — une composition Typst par rapport, puis fusion des PDF.**
Une seule source, un bloc par rapport (`sourceDesRapports`) : chaque bloc
garde sa feuille et ses `#let`. Mesuré : 13 ms par rapport (200 en 2,6 s,
2,2 Mo). Bornes : 300 cartes à l'écran, 500 rapports à l'impression — ce
qui pèse, ce sont les énoncés déposés, relus un à un.

**Contradiction — la direction ne lisait pas les énoncés déposés.** Ils
vivent dans `Colles/<classe>/<semaine>` du dossier du colleur, partagé à
lui seul : l'écran n'en montrait que le nom, l'impression les omettait.
Le dossier `Colles` se partage désormais en lecture au groupe `direction`,
à chaque dépôt et à l'ouverture de l'évaluation. Non éprouvé sur un dépôt
réel : les énoncés déposés de la semaine (MP2) se partageront quand leur
colleur rouvrira sa colle.

## 4 oct. 2026 — après recette

**Contradiction — l'énoncé déposé reste inerte chez le superStaff.** Le
rattrapage « seul » du lot 7 attendait que le colleur rouvre l'évaluation ;
tant qu'il ne le fait pas, le dossier `Colles` reste à lui seul, et la
direction ne lit que le nom. L'administration ne peut pas poser ce partage
à sa place : un dossier de professeur posé ne lui laisse aucun droit
(`poserLArborescence`). Le partage se rattrape désormais aussi à
l'ouverture de *Mes colles* par le colleur — toujours de sa session.

## 11 nov. 2026

**Question — les énoncés ne sont plus une obligation de fin de semaine**
(Sadik : « L'obligation d'envoyer les énoncés dans les rapports de colles
ne devient plus obligatoire en fin de semaine. Un prof peut ne jamais
envoyer ses énoncés. Ajoute-le comme option dans Paramètres aussi. ») :
- *Mes tâches* : les rapports ne sont plus jamais en retard ; la tâche
  s'efface le samedi à 14 h, comme le programme de la semaine suivante.
  Rendre ses rapports complets reste possible, à son gré.
- *Paramètres › LMS › Colles* : « Joindre les énoncés aux rapports », vrai
  par défaut (`colles_voies.enonces`, migration 0182). Décoché, l'énoncé
  n'entre jamais dans le PDF du rapport et ne se montre jamais à l'élève ;
  la case de l'évaluation devient « Envoyer les PDF ».
