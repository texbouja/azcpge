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
