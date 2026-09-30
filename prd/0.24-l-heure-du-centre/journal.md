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
