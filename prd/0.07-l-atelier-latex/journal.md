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
