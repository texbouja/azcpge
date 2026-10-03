# Journal — 0.15.1, audit de la migration vers Better Auth

## 3 oct. 2026

**Contradiction — une faille en ligne, trouvée par l'audit.** La
synchronisation des réglages croyait un cookie que le navigateur faisait
poser au nom de son choix. Éprouvé avant correction, sans session, sur une
adresse inexistante : `200 {"settings":null}` ; après : `403`. Corrigée
avant tout autre lot.

**Chemin écarté — éprouver le bannissement du socle (B2).** Cent échecs
envoyés à `/api/auth/session` montreraient le défaut… en bannissant le
socle un jour. On ferme la porte sans l'éprouver.

**Question → réponse (Sadik).** La durée de session → **celle de Bulwark** :
*Rester connecté*, décoché par défaut ; trente minutes d'inactivité.
