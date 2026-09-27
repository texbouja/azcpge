# 0.14 — Journal

## 27 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** La cohorte (nature, élèves, animateurs,
période de vie, droits fixés à la naissance selon la nature) remplace le
groupe de colle, et peut-être le TP. La classe reste l'inscription, sans
activité, avec ses droits d'annuaire. Droits d'une cohorte après sa
création : éditer, lire seulement, commenter (à venir). Une publication de
professeur est une cohorte dont les élèves sont ceux de la classe. Natures
citées : `soutien`, `simulation`, TP, préparation, colle.

**Contradiction — le groupe de colle dans l'inscription.** Décidé le
26 sept. (journal 0.22, lot 3 : « pas de table de groupes »), faute de la
notion. Levée par cette réponse : `inscriptions.groupe_colle` (175 élèves,
migration 0052), `seances.groupe_colle`, `colles_rotation.groupe`,
`periodes_groupes_colle.groupe` passent à la cohorte. Même sort pour
`inscriptions.groupe_tp` et `seances.groupe_id` / `regles_seance.groupe_id`
(lus par `app/api/sis/appel`, `lib/sis/absences.ts` `surLaFeuille`, les
fiches).

**Relevé — l'existant des droits.** `rbac_ecrans` (rôle × écran × action ×
accès) est déjà atomique par action ; `rbac_liens` (lien × écran × action ×
étendue `classe|soi`) ne connaît que la classe ; `lms_droits` (publication ×
adresse × `lecture|ecriture`) et `lms_publications_classes` au LMS. 61
routes appellent `exigerEcran` ou la portée. Le modèle proposé ajoute la
cohorte comme étendue, sans redécouper les écrans.

**Dépendance.** Le lot 5 de 0.22 (« interroge ») attend l'étape 3 de ce
plan : l'animateur d'une cohorte *Colle* est le lien cherché.
