# 0.22.17 — La planche envoyée

Sadik, 13 nov. 2026 : « Dans Mes colles et Mes simulations, vue Planche,
ajouter un bouton Envoyer qui permet d'envoyer les planches par courriel aux
élèves, par intention. Chaque élève reçoit sa planche au format PDF, le même
que produit déjà le bouton PDF, réglé sur une page en A5. »

## Ce qui change

- Vue *Planche* de *Mes colles* et de *Mes simulations* : un bouton
  **Envoyer**, à côté de *PDF*. Au geste du colleur, après confirmation,
  chaque élève reçoit **sa** planche, de l'adresse du colleur, en PDF :
  la composition du bouton *PDF* (0.22.10), au format A5 portrait, une
  planche par page.
- Les corrections en cours s'enregistrent d'abord, comme pour le PDF.
- Un élève sans planche enregistrée ne reçoit rien ; l'échec d'un envoi
  n'arrête pas les autres. L'écran dit, en données : envoyées, sans
  planche, échecs.
- `POST /api/lms/colles/planches/envoi`, au colleur du créneau seul.

## Lots

1. Le bouton, la route, l'envoi (`lib/lms/planche-envoi.ts`).
