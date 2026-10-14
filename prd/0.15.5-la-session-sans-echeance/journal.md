# Journal — 0.15.5

## 14 oct. 2026

**Contradiction** : 0.02.1 (T6.1) et 0.15.1 (lot 5) tenaient les trente
minutes pour une mesure de sécurité de salle ; à l'usage, la fenêtre restée
ouverte perd son jeton sans revenir à l'écran de connexion, et les modules
s'y disent indisponibles. Sadik retire la mesure.

**Relevé** : le minuteur de Bulwark (`lib/auth/session-idle.ts`, routes
`/api/auth/session`) ne joue que hors du socle — `session-guard` ne les
appelle que si `/api/identite/get-session` rend 404, ce qui n'arrive pas
ici. Laissé tel quel : c'est le chemin de l'amont, inerte chez nous.

**Relevé** : au moment du changement, 36 sessions vivantes, dont 1 de poste
partagé (échéance sous trente minutes), aucune « voir comme ».

**Chemin écarté** : allonger le délai (une journée, une semaine) — la
fenêtre ouverte tomberait dans la même panne, plus rarement, donc plus
difficile à comprendre.

**Relevé** : bascule faite, `POST /api/identite/activite` rend 404 ; puis
migration 0133 (sauvegarde `avant-migration-2026-10-14T18-26-14Z`) : la
session de poste partagé reçoit trente jours ; 36 sessions vivantes, aucune
sous trente minutes.
