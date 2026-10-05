# 0.15.3 — Le mot de passe oublié

Sadik, 6 oct. 2026 : aucun moyen de repli pour qui a oublié son mot de
passe. Et : une nouvelle invitation écrase-t-elle l'ancien ?

## Ce que montre le dépôt

- Better Auth n'a pas de `sendResetPassword` : `request-password-reset` ne
  peut rien envoyer ; la page de connexion n'a pas de lien.
- **Une invitation n'écrase plus rien depuis 0.18** : la route refuse qui a
  rejoint (`deja_rejointe`). Le mécanisme, lui, écraserait :
  `lienDInvitation` retire le mot de passe et ferme les sessions. Qui a
  oublié son mot de passe n'a donc **aucune** issue.
- Les 25 comptes entrés (22 élèves, 2 enseignants, 1 direction) ont tous
  une adresse personnelle ; aucun n'a Google lié.

## Décision — les deux voies (Sadik, 6 oct.)

**1. Mot de passe oublié, à la connexion.** Un lien *Mot de passe oublié ?*
ouvre un champ : l'adresse du centre. Better Auth tire un jeton (1 heure),
le socle envoie le lien **à l'adresse personnelle** — la boîte du centre est
justement ce qu'on ne peut plus ouvrir —, depuis son compte des tâches
(`TACHES_COMPTE`), comme l'avis de quota. La réponse est la même que
l'adresse existe ou non. Un envoi au plus toutes les dix minutes par compte ;
dix demandes par heure et par adresse IP. L'ancien mot de passe vaut jusqu'à
l'usage du lien ; l'usage ferme toutes les sessions ; le TOTP reste exigé.
Pas d'adresse personnelle : rien ne part, et la voie 2 reste.

**2. Réinitialiser, sur la carte d'une personne entrée**, pour qui peut
inviter (`inscriptions › ecrire`), avec confirmation : le mot de passe est
retiré, les sessions fermées, un lien de sept jours part à l'adresse
personnelle depuis la boîte de qui réinitialise — le geste de l'invitation,
nommé pour ce qu'il est. Pour l'élève qui a aussi perdu l'accès à son
adresse personnelle : la scolarité la corrige d'abord, puis réinitialise.

**Le lien mène à la page de l'invitation**, titrée *Nouveau mot de passe*.

**Le journal** (0.18) porte les deux : *X a demandé un nouveau mot de
passe* ; *Y a réinitialisé le mot de passe de X*.

## Lots

| lot | |
| --- | --- |
| 1 | le mot de passe oublié : l'envoi, la page de connexion |
| 2 | réinitialiser depuis la carte |
| 3 | recette en ligne |
