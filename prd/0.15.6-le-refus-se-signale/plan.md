# 0.15.6 — Le refus se signale

Suite de 0.15.5 (Sadik, 14 oct. 2026). L'échéance d'inactivité retirée, une
session peut encore finir : déconnexion depuis un autre onglet ou un autre
appareil, réinvitation, trente jours, fin d'un *voir comme*. Une fenêtre
ouverte ne l'apprenait qu'en revenant au premier plan ; d'ici là, chaque
module s'y disait indisponible.

## Le geste

- **`apiFetch`** : un `401` d'une route du socle (`/api/…`, hors
  `/api/identite/` et `/api/auth/`) émet un évènement du navigateur,
  `azcpge:refus-du-socle`. Rien d'autre : `apiFetch` ne connaît ni les
  états, ni la connexion.
- **Le garde de session** l'écoute et fait ce qu'il fait au retour au
  premier plan : demander au serveur si la session existe encore, et
  seulement alors renvoyer à la connexion, la page gardée pour y revenir.
  Une vérification à la fois, quinze secondes au moins entre deux.
- **Un refus n'est qu'un indice** : un `401` sans rapport avec la session ne
  coûte qu'une vérification.

## Lot

1. `lib/browser-navigation.ts`, `components/providers/session-guard.tsx`,
   leurs épreuves.
