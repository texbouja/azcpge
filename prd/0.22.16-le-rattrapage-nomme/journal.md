# Journal — 0.22.16

## 9 nov. 2026

**Question — réponse** (Sadik) : annuler avec ou sans les courriels de
l'onglet *Semaine* (un par colle, à son colleur et à son groupe) — « sans
courriel par colle ». Les rattrapages par groupe entier, ou des élèves
nommés — « ajouter les élèves nommés ».

**Chemin écarté — retirer la semaine par une période qui interrompt**
(comme des vacances) : elle aurait ôté aussi les cours, et décalé la
rotation de toutes les semaines suivantes.

**Contradiction — deux professeurs s'écrivent autrement dans le PDF** :
« HMAIRROU » (en base HMAIROU), « TIGHOUART » (TIGHIOUART) ; « Arabe » est
la matière CAT.

**Fait le 9 nov.** (scripts temporaires, au nom de sisadmin@, tracés « à la
demande de Sadik, par l'agent ») :

- 120 colles annulées (semaine du 9 nov., MP et MPSI) ; 15 passées ou
  servies à 12 h 41, laissées.
- 89 rattrapages, 159 élèves nommés, publiés sans courriel ; relancé, rien
  ne se double.
- 30 simulations placées sur les créneaux de leurs colleurs, dans la salle
  et à l'heure du PDF (séances reprises à la main) ; deux déplacées de jeudi
  à vendredi (Mme KASKOUS, 16 h et 17 h).
- Calendriers republiés (classes, groupes, professeurs).

**Contradiction — les salles du PDF diffèrent souvent de celles des
créneaux de simulation** : la séance de la semaine prend celle du PDF ; le
créneau garde la sienne.

**Contradiction — « je ne vois mes rattrapages ni dans Mes colles ni dans
Emploi du temps »** (Sadik, 9 nov.). L'import avait publié les rattrapages
en base, sans passer par la publication, qui seule pose leurs séances
(`poserLeRattrapage`) : sans séance, ni emploi du temps, ni *Mes colles*,
ni *Mes tâches*. Et ces séances-là n'avaient pas de créneau : planches et
évaluation n'avaient où se ranger ; et le recalcul du colloscope d'une
classe les aurait retirées (il prenait toute séance `colle`). Corrigé : la
séance porte le rattrapage pour créneau ; les élèves nommés ont la leur,
leur groupe formé pour elle (série « Rattrapages », hors des classes) ; le
recalcul ignore ce qui vient d'une période.
