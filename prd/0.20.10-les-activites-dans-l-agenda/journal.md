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
