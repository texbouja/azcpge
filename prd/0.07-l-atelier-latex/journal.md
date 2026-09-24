# Journal — 0.07, l'atelier LaTeX

## 24 sept. 2026 — ouverture

**Contradiction.** Le draft parle du « groupe tutor ». Aucun `Account/Group`
de ce nom dans Stalwart ; `tutor` est un `Role` (id `h`), porté dans
`roles.roleIds` des comptes. 34 porteurs, dont `recette-totp` (épreuve,
exclu). Même ensemble que `RoleMaison 'tutor'` de `lib/sis/fonctions.ts`.

**Chemin écarté — recopier le hash Stalwart dans Overleaf.** Overleaf vérifie
en bcrypt (`hashedPassword`). Mais `get Account … --fields credentials` rend
`secret: "****"` même sous `admin@mpstar.ma` : Stalwart ne sort jamais un
secret. Seuls les mots de passe tenus en clair (le coffre)
peuvent être repris.

**Chemin écarté — faire vérifier Overleaf par Stalwart à la connexion.**
Contraire au draft (« sa propre authentification ») et au plan 0.05 § 9.7
(l'atelier ne dépend ni du socle ni de Stalwart pour entrer). Stalwart n'est
d'ailleurs pas un serveur LDAP ; il faudrait écrire un module d'auth dans le fork.

**Chemin écarté — `server-ce-scripts/create-user.mjs`.** Il crée le compte et
rend un lien d'activation à envoyer par courrier ; l'atelier n'a pas de SMTP et
les mots de passe passent par un autre canal. Retenu :
`UserRegistrationHandler.registerNewUser` puis
`AuthenticationManager.setUserPassword` dans le conteneur. Ils valident le mot
de passe (8–72, sans partie locale de l'adresse) et reprennent un compte
existant par son adresse plutôt que de le doubler.

**Contradiction (piège du fork).** `modules/registration-page/index.mjs` :
sans `OVERLEAF_ENABLE_REGISTRATION_PAGE`, la page d'inscription s'active dès
qu'aucune auth externe n'est active. `EXTERNAL_AUTH=none` seul **ouvre** les
inscriptions ; `OVERLEAF_ENABLE_REGISTRATION_PAGE=false` est obligatoire.

**Relevé.** Mongo : `boujaida.sadik` (2 projets, `isAdmin=false`, pas de
`hashedPassword`, `thirdPartyIdentifiers: oidc`) et `texadmin` (`isAdmin=true`,
0 projet). `HAVE_I_BEEN_PWNED_ENABLED` non posé : aucun appel sortant sur un
changement de mot de passe. `atelier-mongo` démarré seul pour ce relevé, puis
arrêté.

**Question (Sadik).** `taibi.mimoun` a une credential Stalwart mais aucun
fichier dans le coffre — reprise ou trousseau ? Plan § 8.1.

## 24 sept. 2026 — réponses

**Question § 8 — réponses (Sadik) : les trois recommandations.**
`taibi.mimoun` → trousseau ; un départ du rôle `tutor` est signalé, jamais
supprimé ; `texadmin` supprimé, Sadik administrateur sur son compte.

## 24 sept. 2026 — lot 1

**Contradiction (plan § 2, lot 1).** « `/register` rend 404 » : impossible
dans Overleaf, qui redirige (302 → `/login`) toute route inconnue pour un
visiteur anonyme. Vérifié : `/register`, `/oidc/login` et `/nexiste-pas-xyz`
rendent la même 302 ; `/login` n'a plus ni lien d'inscription ni bouton OIDC ;
`printenv` du conteneur : zéro variable OIDC. Plan corrigé.

**Contradiction (secrets).** `chgrp deploy le coffre refusé :
`ubuntu` n'est pas du groupe `deploy` (le groupe d'`azcpge.env` a été posé par
`root`). Posé à la place : ACL `user:deploy:r`. Consigné dans
le coffre.

**Relevé.** `/opt/atelier/COMPTES.md` réduit à un `LISEZMOI.md` sans secret
(socket, replica set, texmf) ; `COMPTES.md` et les trois `.env*` détruits par
`shred`.

## 24 sept. 2026 — lot 2

**Contradiction (outil).** `registerNewUser` seul échoue : `UserCreator`
exige `analyticsId` (« bug: attributes.analyticsId is missing »), que l'écran
tire de la session. Premier passage : 32 refus, aucun compte à moitié créé,
les 32 entrées neuves détruites par l'outil (refus → `shred`). Corrigé comme
`registerNewUserAndSendActivationEmail` : `crypto.randomUUID()`. Second
passage : 32 créés.

**Relevé.** Outil en `.mjs` (plan disait `.sh`) : c'est la langue de
`scripts/`. `STALWART_*` pris dans l'environnement, jamais lus dans
un fichier du coffre (« rien du code ne le lit »). `texadmin` supprimé par
`server-ce-scripts/scripts/delete-user.mjs --skip-email`.

**Épreuve (HTTP réel, `POST /login`).** `boujaida.sadik` (mot de passe de
le coffre) → 200, `/project` 200 ; `elhosainy.ikbal` (trousseau) → 200,
`/project` 200 ; un élève (`touilila.ilyas`) → 401. Effet de bord : un
`lastLoggedIn` posé sur `elhosainy.ikbal`, sans autre trace.

## 24 sept. 2026 — lot 3

**Épreuve (jetable).** `jetable.atelier@mpstar.ma` créé dans Stalwart (id
`md`, rôle `tutor`, sans credential ni groupe). Outil : créé + trousseau ;
rejeu : 0 à poser. Le jetable change son mot de passe par
`POST /user/password/update` (la route de l'écran) → 200 ; outil : entrée
périmée détruite. Stalwart `delete md` → l'outil le signale en départ, sans
supprimer. `delete-user.mjs` → recompte : 33 `tutor`, 33 comptes, 32 entrées
au trousseau, `jetable.atelier` absent de Stalwart.

**Relevé.** `db.deletedUsers` garde 2 fiches (`texadmin`, le jetable) :
suppression douce d'Overleaf, adresse comprise. Sans effet sur l'entrée.

**Relevé (téléphone, Playwright iPhone 13).** `/login` : largeur 390 = vue,
aucun lien d'inscription. Deux restes amont, hors périmètre : le lien « Mot de
passe oublié ? » demeure alors qu'aucun courrier ne part (plan § 3), et le
bouton se lit « Identifiant » (traduction fr de *Log in*).
