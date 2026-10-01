# Journal — 0.04.2, les notifications

## 21 sept. 2026 — l'inventaire, et ce qu'il a coûté de le faire dans l'ordre

**Reproche de méthode, mérité.** J'ai commencé par lire le code du fork.
Sadik : « *La doc en priorité, ensuite la confirmation par le code. Tu ne peux
remonter à toutes les fonctions simplement en explorant le code.* » Puis, une
fois l'exploration reprise : « *Ton exploration n'a pas touché à bulwark.* »

Les deux fois il avait raison, et pour la même raison : **le code montre ce
que le fork fait, jamais ce que la brique permet**. L'ordre `doc → serveur
posé → code` a livré en quelques appels trois choses que la lecture du code
n'aurait pas données — `urn:ietf:params:jmap:webpush-vapid` (RFC 9749), que le
socle ignore ; `CalendarAlarm`, que rien n'appelle ; et la boîte de
notifications serveur (`ShareNotification`, RFC 9670), fermée en écriture par
la norme elle-même.

**Question de Sadik : peut-on verrouiller l'activation des notifications ?**
Réponse en trois étages, dont un seul est un vrai mur. Le réglage applicatif
se verrouille aujourd'hui sans code (`restrictions.emailNotificationsEnabled`
= `{ locked: true, value: true }`). L'invite se rend insistante par un petit
changement. **La permission du navigateur ne nous appartient pas** : aucun
site ne se l'accorde à lui-même, et seule l'administration du poste
(`NotificationsAllowedForUrls`) la donne sans demander — réaliste sur les
machines du centre, pas sur les téléphones personnels.

L'intention — « l'utilisateur n'a qu'à bloquer au niveau système » — suppose
un défaut à *activé*. Sur le web le défaut est **désactivé**. Le détail est
au plan, §4.

## 21 sept. 2026 — lot 1, le rappel d'appel

**Chemin écarté : l'alarme de calendrier.** `CalendarAlarm` enverrait le mail
sans une ligne de code, mais une alarme part à un décalage fixe : elle ne peut
pas savoir si l'appel a été fait. Écartée pour ce rappel-ci, retenue pour ce
qui ne dépend que de l'heure.

**Chemin écarté : réutiliser `expedierInvitation`.** Sa documentation dit
« *ni compte de service, ni minuteur* » — la réutiliser telle quelle l'aurait
démentie. L'envoi est donc extrait dans `lib/sis/courrier.ts`, et
`expedierInvitation` y délègue en gardant ce qui lui appartient : elle part au
nom de qui invite. Un seul chemin d'envoi, deux gestes distincts.

**Contradiction relevée en écrivant les épreuves : le Maroc a changé
d'heure.** Mon premier jeu de tests codait en dur UTC+01 pour
`Africa/Casablanca` et échouait. Ce n'était pas une donnée périmée :
**tzdata 2026c fait passer le Maroc à UTC+00 le 20 septembre 2026** (décret
2.26.530) — avant-hier. Vérifié sur les trois machines : l'hôte, le conteneur
`azcpge` (ICU) et `sis-db` concordent tous sur UTC+00.

> C'est exactement ce que la règle des heures protège : aucun code ne porte de
> fuseau et aucun n'en emprunte. L'hôte tourne en CEST, et rien n'en a
> souffert. L'épreuve, elle, avait triché — elle dérive désormais son instant
> du fuseau au lieu de l'écrire.

**Décision prise, et réversible : l'expéditeur est `sisadmin@mpstar.ma`.** Il
existe, il a une boîte et une identité d'expédition (vérifié), et son mot de
passe est déjà dans le coffre. **Question à Sadik** : un compte
dédié — `scolarite@mpstar.ma` — se lirait mieux dans la boîte d'un
professeur. Créer un compte touche l'annuaire de production ; je ne l'ai pas
fait. Le changement se réduit à une variable d'environnement.

**Recette.** Sur données réelles, sept séances de ce matin sans appel, chacune
avec le bon professeur résolu (remplaçant s'il y en a un, sinon
l'affectation). **Rien ne leur a été envoyé** : sept mails à de vrais
enseignants ne se décident pas sans Sadik. Le chemin d'envoi a été éprouvé sur
sa seule boîte — message reçu à 09h32Z, expéditeur `sisadmin@mpstar.ma`, sujet
« Appel non fait : MP2 — Mathématiques (08:00) ». Le mail lui est laissé : il
y verra la forme exacte.

**Le `cron` n'est pas posé.** Une tâche qui écrira chaque matin à sept
professeurs est une mise en service, pas une étape d'exécution. La ligne est
prête dans l'en-tête de `scripts/rappeler-l-appel.sh` ; elle attend un accord.

## 1ᵉʳ oct. 2026 — le rappel d'appel en service

**Question → réponse (Sadik)**, au chantier 0.25 : « Oui installe les
rappels cron pour les deux. » La ligne est posée dans la crontab
d'`ubuntu`, toutes les cinq minutes, avec celle du rappel du cahier de
textes. Avant de la poser, l'enveloppe a dû apprendre à trouver Node sous
cron (nvm) : sans quoi chaque passage aurait échoué en silence.
