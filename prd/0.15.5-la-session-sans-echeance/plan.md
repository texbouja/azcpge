# 0.15.5 — La session sans échéance d'inactivité

Sadik, 14 oct. 2026 : le délai de déconnexion automatique provoque plus de
pannes qu'il ne résout de problème de sécurité. Il est supprimé.

## Le constat

Trente minutes d'inactivité (0.02.1, arbitrées le 18 sept. ; reprises par le
socle en 0.15.1) fermaient au serveur la session d'un poste partagé. Une
fenêtre restée ouverte ne le savait pas : elle ne le découvrait qu'au retour
au premier plan (`session-guard`), et pas toujours — sans jeton, sans écran
de connexion, chaque module répondait « indisponible ».

## Le geste

- **Plus d'échéance d'inactivité** : la session du poste partagé a l'échéance
  de toute session (trente jours, sans renouvellement) ; son cookie meurt
  toujours avec le navigateur. *Rester connecté* garde son sens : trente
  jours sur l'appareil, renouvelés.
- **Plus de battement** : `POST /api/identite/activite` et son émission par
  le client sont retirés.
- **Les sessions ouvertes** avant la bascule reçoivent la même échéance
  (migration 0133, passée après la bascule).
- Restent : la fermeture avec le navigateur, la déconnexion, la fin d'un
  *voir comme*, la fermeture des sessions par une réinvitation.

## Lot

1. Code, migration, message de *Rester connecté*.
