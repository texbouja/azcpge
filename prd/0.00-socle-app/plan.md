# 0.00 — socle-app : plan d'exécution

## Position

Premier chantier — `0.00` avant toute chose. Il met en ligne le socle (le
webmail forké) : un hôte en service et sain, sur la machine unique. Ce n'est
pas la « mise en service » de la plateforme (majeur `1.x` — landing, menu,
modules `sis`/`lms`) : le chantier n'a pas la prétention de faire vivre les
modules, seulement de poser la porte d'entrée du courrier.

## Objectif

`az.mpstar.ma` sert le fork Bulwark **1.9.2**, construit en local (« image
vanilla » : Dockerfile amont inchangé), authentifié **sans courtier** par le
login du fork contre l'instance Stalwart existante (`mail.mpstar.ma`), dont
les données utilisateurs restent telles quelles. Aucune retouche dans
Authentik ; aucune modification de Stalwart attendue (CORS `*` vérifiée par
sondage).

## Décisions actées

- **Identification sans courtier** : Authentik n'est pas repris (FOUNDATIONS).
  La session vit dans le socle, Stalwart reste l'unique vérité des comptes et
  des mots de passe ; le logout tue la session — pas de session d'application
  survivante (faille du schéma à courtier).
- **Nom présenté** : « Communications » (`APP_NAME`/`APP_SHORT_NAME`).
- **Locales** : `en` et `fr` sont les locales du centre ; les autres restent
  supportées dans le code mais ne sont pas renseignées. Locale par défaut à la
  construction : `fr` (`NEXT_PUBLIC_DEFAULT_LOCALE`).
- **Construction/déploiement Docker** : sous `deploy` (`sudo -u deploy`),
  jamais de `sudo` vers `root` (AGENTS.md). Ce qui exige `root` → Sadik.
- **Droits du dépôt** : calqués sur `/opt/cpge` — racine `deploy:deploy`,
  ACL `user:ubuntu:rwX` et `user:deploy:rwX` (+ default), contenu conservé
  `ubuntu:ubuntu`.

## Portée

Fait | Pas fait (chantiers suivants)
--- | ---
Build local de l'image (gates, npm ci, next build, standalone) | Landing et menu de connexion de l'hôte unique
vhost nginx + certificat `az.mpstar.ma` | Écrans `sis`/`lms`, RBAC dans la base module (invariant : les rôles ne vivent pas dans la couche d'identité)
Auth maison : login du fork → Stalwart (mot de passe + TOTP) | Authentification sociale (client OIDC direct + courtier maison via compte maître — plus tard)
Marque reprise de `/var/www/marque` | Retraits dans Authentik des services existants (hors champ)
Recette login / TOTP / logout / admin / mobile | Toute modification du Dockerfile (rester vanilla)

## Répartition des rôles

| Acteur | Ce qu'il peut exécuter |
| --- | --- |
| agent | tout ce qui vit dans `/opt/azcpge` (édition, gates de dev, commits) |
| `deploy` (`sudo -u deploy`) | `npm ci`/gates, `docker build`, `docker compose` — la bascule complète |
| Sadik (root) | pose système : ACL/droits du dépôt, vhost nginx, certificat |

## Inconnues au lancement

Voir `journal.md` — les réponses (nom, locales, deploy) y sont consignées.

## Lots

### 1 — Mémoire et arbitrages ✅
- AGENTS.md : section « L'utilisateur deploy ».
- FOUNDATIONS.md : acter l'identification sans courtier.
- `prd/0.00-socle-app/` : draft, plan, journal.
- Vérifs : `npm run typecheck` (gates du lot).
- Commit : `docs: acter l'identification sans courtier et le socle`.

### 2 — Droits du dépôt et hôte (Sadik)
- `chown deploy:deploy /opt/azcpge` puis ACL `setfacl` (modèle `/opt/cpge`).
- Vérif agent : `sudo -u deploy -- bash -lc 'cd /opt/azcpge && test -w .'`.

### 3 — nginx et certificat (Sadik ; contenu préparé par l'agent)
- Vhost `az.mpstar.ma` calqué sur `pim.mpstar.ma` : port 80 (acme + redirect
  301), 443 → `127.0.0.1:3095`, `location /marque/`, `client_max_body_size
  50m`. Pas de `sondes.conf` (Front Next, pas de ban côté serveur mail).
- `certbot certonly --webroot -w /var/www/acme -d az.mpstar.ma`.
- Vérif : `curl https://az.mpstar.ma`.

### 4 — `azcpge.env` (hors dépôt — agent)
- `JMAP_SERVER_URL=https://mail.mpstar.ma`, `STALWART_FEATURES=true` → état
  `env-managed` (`lib/setup/state.ts`), wizard désactivé d'office.
- `SESSION_SECRET`, `SETTINGS_SYNC_ENABLED=true`, `ADMIN_PASSWORD`,
  `TRUSTED_PROXY_DEPTH=1`, `LOG_FORMAT=json`, `LOG_LEVEL=info`,
  `BULWARK_TELEMETRY=off`, `BULWARK_UPDATE_CHECK=off`.
- Marque : monogrammes/marque de `/var/www/marque`, `PWA_THEME_COLOR=#861932`,
  `PWA_BACKGROUND_COLOR=#F4EBE3`, `LOGIN_COMPANY_NAME=Centre Al Zahrawi`.
- Absences volontaires : `OAUTH_*`, `AUTO_SSO`.
- `BUILD_ARGS="NEXT_PUBLIC_DEFAULT_LOCALE=fr"` (support ajouté à la bascule).

### 5 — Bascule (deploy, tmux)
- `bash scripts/bascule.sh` sous `deploy`, en tmux détaché.
- Gates → build `azcpge:latest` (+`prev`) → `compose up -d` → santé
  `/api/health` → smoke accueil (302 login attendu).
- `BUILD_ARGS` dans `azcpge.env` transmis au `docker build`.

### 6 — Recette
- Login mot de passe (compte réel) → lire/écrire, onglets, navigation.
- TOTP si `totp_required` ; sinon écran login intègre.
- Logout : la session meurt réellement (retour au login, aucune orpheline).
- Admin `/admin` + accès auto Stalwart (`STALWART_ADMIN_ACCESS=auto`).
- Responsive : login + courrier sur téléphone (condition de livraison).

## Livraison

- Jour D : bascule en ligne, recette passée, journal clôturé, `plan.md` +
  section d'état (prévu vs réel), tag `v0.00` si confirmé.

## État

(insérer à la clôture : ce qui était prévu vs ce qui a eu lieu)