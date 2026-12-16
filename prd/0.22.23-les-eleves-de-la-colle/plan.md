# 0.22.23 — Les élèves de la colle

Sadik, 16 déc. 2026, devant les groupes du 2ᵉ trimestre des MP (document
de la direction : groupes G, L, T, B, simulations individuelles) : « les
anciens groupes doivent rester puisqu'ils sont attachés à des colles déjà
effectuées. Le mieux je pense est de gérer les colles individuellement pour
chaque élève et que le groupe ne devienne qu'une commodité du colloscope et
des planches de colles, commodité qui ne laisse pas de trace dans la base
ailleurs. » Retenu le même jour : cette voie, **et un colloscope par
trimestre**.

## Ce qui était

- Les notes, les planches, les absences d'une colle sont déjà par élève.
  **La liste de ses élèves ne l'est pas** : elle se lit à chaque fois dans
  le groupe de la séance (`seances.cohorte_id` → `cohortes_membres`, les
  inscrits de sa classe). Une appartenance n'a pas de date : changer un
  groupe change, rétroactivement, les élèves de toutes ses colles passées.
- **Un colloscope par classe et par an.** L'importer de nouveau le
  remplace ; ses créneaux disparaissent, et les séances passées perdent
  leur lien (`creneau_colle_id`, `ON DELETE SET NULL`) — celui par lequel
  le relevé retrouve les évaluations, et la planche sa séance.
- Une simulation n'a qu'un élève par créneau et par semaine
  (`simulations_semaines`) : les duos B et les groupes T n'y entrent pas.

## Ce qu'on fait

- **`seances_eleves`** : la séance de colle ou de simulation porte ses
  élèves. Le groupe la remplit quand la colle se pose ; une séance passée
  ou dont l'appel est fait ne change plus. Une simulation individuelle a un
  élève, un duo deux, un groupe T trois ; un rattrapage nomme les siens.
- **Le groupe redevient une commodité** : le colloscope tourne sur lui, la
  planche s'en sert pour préparer. Son nom reste sur la séance comme
  étiquette (la colonne *Groupe* du planning), jamais pour en tirer les
  élèves.
- **Un colloscope par trimestre** : celui du T2 s'importe à côté de celui
  du T1, qui reste tel quel avec ses créneaux.
- **Les groupes du T2 des MP** posés depuis le document de la direction :
  G et L en colles, T, B et individuelles en simulations.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la liste figée** | la table et son remplissage, depuis les groupes du T1 encore intacts (migration seule, additive) |
| 2 — **la liste lue** | tout ce qui lisait les élèves d'une colle dans son groupe les lit sur la séance ; le placement et les rattrapages l'écrivent ; une séance à venir suit son groupe |
| 3 — **le colloscope du trimestre** | un colloscope par classe, nature et trimestre ; l'import n'en remplace qu'un |
| 4 — **les simulations à plusieurs** | duos et groupes T : une simulation porte ses élèves, pas un seul |
| 5 — **az, le T2 des MP** | les séries et groupes du document, les colloscopes du T2 importés (`scripts/az`) |

## Lot 1

Migration additive : la table, puis, pour chaque séance `colle` ou
`simulation`, l'union de ce qui la désigne aujourd'hui —

- les membres de son groupe inscrits dans sa classe cette année-là ;
- qui y a une présence ou une absence ;
- qui y a une évaluation ou une planche (même créneau, même semaine).

Le code en service l'ignore. Un compte des séances restées sans élève sort
à la migration. **Elle doit passer avant que quiconque touche un groupe du
T1.**

## Lot 2

- **Écrivent la liste** : le placement du colloscope (posée ou corrigée),
  le placement d'une simulation, la publication d'un rattrapage. Un groupe
  modifié (déplacement d'un élève, import des groupes, fiche d'une cohorte)
  reprend ses séances **à venir sans appel** ; les autres ne bougent plus.
- **La lisent** : *Mes colles* (colleur et élève), la colle de la planche
  et de l'évaluation, le fil de la colle, la feuille d'appel, l'emploi du
  temps de l'élève, les rencontres d'une simulation, les tâches des
  planches et des simulations.
- **Restent au groupe** : les calendriers de groupe chez `diffuseur@`
  (une commodité de lecture, par cohorte) et l'avis d'une colle
  reprogrammée — qui doit trouver le groupe dans la série du colloscope,
  au lot 3.

## Lot 3

- **`colloscopes.debut_le`** (migration 0213, additive) : le premier jour
  d'un colloscope ; il court jusqu'à la veille du suivant de sa classe. Vide :
  depuis le début de l'année. L'unicité devient (classe, année, nature,
  début).
- **Ses semaines** sont celles des bornes du niveau, limitées à ses jours
  (`fenetresDuColloscope`) : sa rotation part de sa première semaine.
  L'intégration ne voit que les séances de ses jours.
- **Qui lit lequel** : la semaine (onglet *Semaine*, reprogrammation,
  mention d'une issue) lit celui de sa semaine ; l'export et le recalcul
  depuis l'Agenda, tous ; *Table*, l'intégration de l'année et la
  publication, le dernier. Les colles à rattraper se lisent dans tous.
- **L'import ne remplace que le dernier** ; un trimestre passé garde ses
  créneaux, donc ses notes.
- **La série courante** d'une classe est celle de son dernier colloscope
  (`serieDe`) : le placement d'un élève y écrit.
- **Reste au lot 3 bis**, s'il le faut : choisir dans *Table* un trimestre
  passé ; l'avis d'une colle reprogrammée cherche encore le groupe par son
  nom.

Le colloscope du T2 de chaque classe est posé par `scripts/az/colloscope-t2.ts`
depuis le planning de la semaine du 14 déc. (Sadik, 16 déc.) : c'est aussi
le lot 5 pour les groupes des MP.
