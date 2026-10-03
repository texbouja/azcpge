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

**Contradiction — « Voir comme » disparu chez une superStaff (Sadik).** Le
rôle était là. Connectée en poste partagé (lot 5), elle est entrée dans la
démonstration : sa propre session, gardée dans `admin_session`, n'avait
plus de battement — c'était la session regardée qui battait — et s'est
fermée au bout de trente minutes. Au retour, rien à rendre : sans
session, le menu ne proposait plus rien. Deux voies menaient à cet
entre-deux, l'autre étant l'échéance d'une heure de la démonstration, qui
emportait le bandeau et son *Terminer*. Corrigé : le battement tient en vie
la session gardée ; une session « voir comme » échue rend la sienne à qui
regardait (au retour au premier plan, à l'ouverture du menu) ; un poste
partagé le reste au retour. Éprouvé en ligne, en avançant les échéances en
base.
