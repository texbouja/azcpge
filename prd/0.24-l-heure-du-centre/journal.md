# Journal — 0.24, l'heure du centre

## 30 sept. 2026 — l'ouverture

**Contradiction — les navigateurs et Stalwart n'ont pas tzdata 2026c.**
Recette de 0.23 (lot 2) : un commentaire et une publication de la même
minute, 20:47 et 21:47. Node et le conteneur (tz 2026c) : 20:48 à
Casablanca ; Chromium 147 : 21:48. Sadik signale le même écart au
calendrier. Mesure sur un compte jetable de rôle staff (le seul qui écrit
dans un calendrier), détruit ensuite : Stalwart rend `utcStart` 08:00Z pour
un 8 h flottant, 07:00Z pour un 8 h `Africa/Casablanca` le 5 oct. — sa base
est périmée elle aussi.

**Chemin écarté — une base de fuseaux embarquée** (polyfill `Intl`) pour
que tout instant s'affiche juste, courrier compris : une dépendance lourde
pour un écart que la mise à jour des navigateurs efface. On retire la
conversion là où l'heure est murale, et le serveur convertit le reste.

## 30 sept. 2026 — Stalwart et tzdata

**Question → réponse (Sadik)** : monter Stalwart pour guérir les événements
créés au calendrier ? Relevé : v0.16.24 (27 sept.) embarque les mêmes bases
de fuseaux que v0.16.19 — `chrono-tz` 0.10.4 (juillet 2025), `jiff-tzdb`
0.1.8 —, antérieures à tzdata 2026c. « On attend la mise à jour tzdata. On
reste sur la version actuelle de Stalwart. » Un événement créé au
calendrier garde son heure de trop d'ici là.
