# 0.15.4 — Le lien qui tient

## Le constat (14 oct. 2026)

Un élève invité ouvre son lien : « Lien expiré ou déjà employé ». L'invitation
est partie plusieurs fois en quelques minutes — envois lents, abandonnés par le
navigateur (499) mais menés à terme par le serveur, relancés à la main, depuis
deux comptes. Chaque envoi annulait le lien du précédent (0.18) : l'élève a
ouvert un courrier plus ancien que le dernier.

## Le geste

- **Relancer dans l'heure renvoie le même lien.** Un lien émis depuis moins
  d'une heure, encore inemployé, part de nouveau tel quel ; au-delà, un lien
  neuf annule l'ancien, comme en 0.18. Un lien employé n'existe plus : celui
  qui a rejoint reçoit toujours un lien neuf.
- **La page du lien périmé** renvoie au dernier courrier reçu.

## Lot

1. `lib/identite/invitation.ts` ; message `lien_invalide` ; épreuve
   `identite-invitation-lien.test.ts`.
