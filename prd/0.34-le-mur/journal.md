# 0.34 — Journal

## 2026-10-11

**Contradiction.** *Prévenir* sur une publication d'activité n'envoie rien
aux membres : `envoyerAvis` (`lib/lms/publications.ts`) ne lit que
`lms_publications_classes`, jamais `lms_publications_cohortes`, alors que
`lms-formulaire.tsx` offre la case aux deux. Le lot 5 doit couvrir les
cohortes (membres + animateurs, via `destinatairesDesCohortes`), sinon le
Flux d'une activité resterait vide.

**Contradiction.** `staff` n'a aucune ligne RBAC `lms` (0047, « sans LMS »)
et 0.23 § 4 fait du superStaff un spectateur du LMS. Le draft ouvre
*Nouvelle annonce* aux deux : droit `annoncer` neuf, staff limité à la
section *Annonces* ; questions 5 du plan.

**Question** (§ 9 du plan, six points). Réponse de Sadik, même jour : les
six propositions retenues telles quelles — Flux = courrier ; activité formée
annoncée ; pas de lecture par les autres professeurs de la classe ; courrier
toujours ; superStaff commente tout, modère les siennes ; retrait par
l'auteur.
