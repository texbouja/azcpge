# 0.20.10 — journal

## 12 nov. 2026

**Contradiction — « seul Maths est listé ».** La route des activités du LMS
(`lib/lms/cohortes-route.ts`) ne propose que les matières que le
professeur enseigne : pour Sadik, les mathématiques.

**Contradiction — la nature *Concentration* existe deux fois.** Dans
l'Agenda (`natures_du_temps.concentration`, qui interrompt l'emploi du
temps) et dans les activités (`cohortes_natures.concentration`, posée le
11 nov.). Un événement d'activité ne peut donc pas prendre la nature de son
activité pour type : il prend la nature du socle `activite`, et l'activité
par `periodes_cohortes`.

**Contradiction — une activité couvre plusieurs classes, les calendriers de
groupe se comptaient par classe.** `correctifs.ts` lisait un groupe par
(cohorte, classe) : un calendrier d'activité se serait publié une fois par
classe de ses membres. Un par groupe désormais. Son nom ne double plus
celui de la série quand ils sont égaux (« MPSI MPSI »).

**Contradiction — la feuille d'appel d'un groupe signale les inscrits
« sans groupe ».** Pour une activité, les non-membres de la classe ne sont
pas concernés : le compte est nul.

**Relevé — une concentration découpée en groupes.** « Concentration de
Novembre » est une série dont « Novembre - MP Groupe 1 » est une cohorte
(89 élèves). Un événement vise une cohorte ; viser d'un geste tous les
groupes d'une série reste à faire, si le besoin vient.

**Contradiction — la direction ne pouvait pas former d'activité.** Former
exigeait `lms.publier`, que `superStaff` n'a pas ; *Nouvelle activité* lui
était même retirée (`publier && !tout`). Elle forme désormais, sans
publier : les publications de l'activité restent à ses animateurs, qui
gardent la case « la direction peut accéder » (0.20.7).

## 15 nov. 2026

**Contradiction — la séance d'un groupe montrait le professeur de la
classe.** Un élève de MP1 en GA3 aurait vu ses mathématiques de
concentration avec son professeur de MP1, non M. Boujaida, qui encadre le
groupe ; et le professeur de MP1 aurait vu dans son emploi du temps les
séances de tous les groupes. L'encadrant de l'activité qui enseigne la
matière tient désormais la séance (`remplacant_id`) : il paraît à l'élève,
et fait l'appel.

**Relevé — la concentration 1 de novembre en place** (Sadik, 15 nov. ; PDF
`Concentration1_*`, EDT de la semaine du 16). Réponses de Sadik : jours du
19 au 21 (non du 20 au 21) ; les périodes « Semaine de concentration 1 »,
qui couvraient du 16 au 22 et visaient aussi ECS1 et ECS2, réduites au
19–21, MP et MPSI seuls ; le DS de chimie MPSI du 20 retiré ; les
rattrapages du 16 et du 17 gardés. Posés : dix activités (GA1–3, GB1–2 par
niveau, élèves et encadrants des PDF), 51 épreuves intégrées (168 séances,
chacune à son encadrant), 135 créneaux de colle annulés la semaine du 16, un
jour férié le 18 (toutes classes). Un élève de MP*, EL YAAGOUBI Adam,
n'est dans aucun PDF : il n'a pas de groupe.

**Contradiction — lundi et mardi exclus des règles.** Les règles de MP et
de MPSI portaient en dates exclues toute la semaine du 16 (calendrier
annuel) : réduire les périodes ne rendait pas les cours. Le 16 et le 17
retirés de 141 règles ; le 18 reste exclu.

**Contradiction — un groupe de plus de 42 lecteurs n'a pas de calendrier.**
`Sharing.maxShares` vaut 42 ; les groupes GB (43–44 élèves, plus la
scolarité) sont refusés, et la tâche des correctifs s'arrêtait au premier
refus — les groupes rangés après n'étaient plus publiés. Un refus se dit
désormais, sans arrêter les autres.

**Question → réponse (Sadik, 15 nov.) — les professeurs et les activités
de la concentration.** « Les profs ne doivent voir que les activités de la
concentration dans lesquelles ils interviennent, et aucun ne doit pouvoir
éditer l'activité elle-même (y compris boujaida.sadik@, qui en a créé
quelques-unes au départ). Ils doivent bien sûr pouvoir y publier. »
`editer` ouvrait à l'encadrant la publication **et** la correction de
l'activité. Une activité formée par la direction (créateur `admin`,
`superStaff` ou `staff`) ne se corrige ni ne se retire désormais que par
elle ; ses encadrants y publient. *Novembre - MP Groupe GA1*, formée par
boujaida.sadik@ (professeur), est rendue à sisadmin@ : il ne la voit plus,
n'y intervenant pas.

**Question → réponse (Sadik, 15 nov.) — le mot « remplacement » et les
documents des séances.** « Retire le mot 'Remplacement' partout dans l'UX
[…] Ne mets rien à sa place. » Le seul à l'écran était le badge de *Ma
semaine* (`ma_semaine_remplace`), que portait chaque séance de
concentration tenue par son encadrant : retiré. « Annuler le remplacement »
de la messagerie (l'adresse d'expéditeur) et les verbes « remplacer »
(texte, colloscope) sont d'un autre sens : laissés. — « Mes tâches doivent
contenir un rappel des séances, pour inciter les profs à publier les
documents de travail […]. La tâche est exécutée quand le prof publie. » Une
tâche par épreuve d'activité qu'il tient, du lundi de sa semaine à son
début ; faite quand il a publié dans l'activité, dans la matière — la
k-ième épreuve d'un groupe dans une matière demande k publications.

**Question → réponse (Sadik, 15 nov.) — le plafond des partages.** « Oui,
relève la limite. On aura probablement besoin de la relever encore plus à
d'autres occasions, mais 64 suffit pour l'instant. » `Sharing.maxShares`
porté de 42 à 64, puis l'action `ReloadSettings`, sans laquelle la valeur
posée ne s'applique pas (comme le 28 sept., 0.20.1). Les calendriers des
quatre groupes GB publiés.

**Contradiction — le « remplacement » aussi dans les préparations.** Un
professeur d'ECS, responsable de sa séance de préparation sans être
titulaire de la matière, s'y voyait marqué : c'était le même badge de *Ma
semaine*, retiré le 15. L'emploi du temps colorait encore son nom comme
celui d'un autre que le titulaire : la couleur part aussi. La donnée
(`remplacant_id`) reste.

**Question → réponse (Sadik, 15 nov.) — « L'appel aussi dans Mes tâches
pour la concentration. »** Le rappel d'appel ne lisait que les cours, TD et
TP. Les séances d'activité y entrent : une tâche par classe des membres,
comme la feuille d'appel, à l'encadrant qui tient la séance.

**Question → réponse (Sadik, 15 nov.) — une seule liste d'appel.** « Y
a-t-il un obstacle à présenter une seule liste pour l'appel au lieu d'une
liste par classe d'origine ? » Aucun : l'absence reste sur la séance de la
classe de l'élève (la scolarité la justifie et la compte par classe), la
liste unique n'est qu'une présentation. La route d'appel nomme l'activité
d'une séance et ses séances sœurs (même événement, même début) ; la fenêtre
les lit toutes et montre ses élèves d'un tenant, leur classe en regard,
puis écrit chacun sur sa séance. Une classe qui ne s'écrit pas se nomme, et
valider de nouveau la reprend. *Mes tâches* n'a plus qu'un appel par
épreuve, *Absences* qu'une ligne. Les DS gardent leurs sections par classe.

**Question → réponse (Sadik, 15 nov.) — tout par les fenêtres.** « Toutes
les modifications de ce matin doivent maintenant être possibles dans les
modales, et non seulement par la base et des scripts. » Ce qui ne l'était
pas : (1) une case **Séances en présentiel** sur l'activité (migration
0184, `cohortes.presentiel`) — seules ces activités sont des natures de
l'Agenda ; « pour l'instant, seule la Concentration s'appuie sur des
séances en présentiel » : la migration ne la pose que sur les dix groupes
de novembre ; (2) **Publier** une épreuve, dans l'Agenda, comme un devoir
(`periodes.publiee_le`) : intégrée, elle est dans l'emploi du temps ;
publiée, dans *Mes tâches* (documents, appel) et *Absences*. Retirée des
emplois du temps ou corrigée, elle se dépublie. Les 51 épreuves intégrées
le 15 sont publiées par la migration. Le reste se faisait déjà à l'écran :
les membres et encadrants d'une activité, ses dates, l'annulation d'une
colle (onglet *Semaine*), un jour férié (Agenda), l'encadrant d'une séance
(déduit de la matière).
