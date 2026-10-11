# 0.50 — Journal

## 2026-10-11

**Contradiction.** Le draft demande « une interface WOPI vers Files » : elle
existe, amont (`ca7fbbe4`, Bulwark #425) — `lib/wopi/*`, `app/api/wopi/*`,
`components/files/wopi-editor.tsx` ; quota déjà branché (`refusAuWopi`,
0.10.4). Jamais servie : `wopiClientUrl` absent de `/app/data/admin/config.json`.
CSP (`proxy.ts`) ouvre `frame-src`/`form-action` à l'origine de
`wopiClientUrl`, sans autre réglage.

**Contradiction.** `mintWopiToken` embarque `creds.authHeader` (TTL jeton
WOPI 6 h) ; sous l'identité du socle c'est `Bearer <jetonAuNomDe>`,
`DUREE_DU_JETON = 15 * 60` (`lib/identite/jeton.ts`). Tout GetFile/PutFile
après 15 min → 401 Stalwart → enregistrement perdu. Lot 1 : le jeton porte
`adresse` + `sujet` (+ `regarde`), `wopiContext` signe un jeton frais
(`jetonAuNomDe`) par appel.

**Contradiction.** `SupportsLocks: false`, LOCK/UNLOCK acquittés à vide.
OnlyOffice WOPI émet Lock/RefreshLock (`wopi.refreshLockInterval` 10 m,
expiration 30 min) ; doc REST : `X-WOPI-Lock` manquant → 400, conflit → 409.
FileNode n'a pas de verrou : table au socle (lot 2).

**Relevé.** Image `onlyoffice/documentserver` : plus haute étiquette 9.4.0.1
(poussée 2026-07-22). Docker : `WOPI_ENABLED` (défaut false), `JWT_ENABLED`
(true), `JWT_SECRET` (aléatoire si absent → à fixer au coffre),
`ALLOW_PRIVATE_IP_ADDRESS` (false ; requis si WOPISrc pointe sur le réseau
des conteneurs). Volumes CE : `/var/log/onlyoffice`, `/var/lib/onlyoffice`
(cache), `/var/www/onlyoffice/Data`. Exigences : 4 Go RAM, 2 cœurs, 2 Go
swap. Machine : 6 cœurs, 11 Go (7 libres), swap 4 Go, disque 119 Go libres.

**Relevé.** `office.mpstar.ma` → 169.58.239.245 (eth0 de la machine).
Aucun vhost (`sites-enabled` : az, mail, mpstar.ma, tex).

**À décider au lot 5.** Discovery : `urlsrc` est construit sur l'hôte de
la requête — la lire par l'adresse publique, sinon les URL d'édition
pointent sur l'hôte interne. WOPISrc (`wopiHostUrl`) : par le réseau des
conteneurs (`http://azcpge:3000`, avec `ALLOW_PRIVATE_IP_ADDRESS=true`)
plutôt qu'en épingle à cheveux par nginx.

**Contradiction.** `tex.mpstar.ma` pose `proxy_read_timeout 600s` au niveau
`server`, mais inclut `snippets/proxy-common.conf` dans la `location`, qui y
fixe 300 s — la valeur de la `location` l'emporte : le 600 s de l'atelier
n'a jamais servi (hors de ce chantier, signalé à Sadik). Pour
`office.mpstar.ma`, en-têtes recopiés dans la `location`, délais à 3600 s
(WebSocket d'édition).

**Question** (§ 7 du plan). Réponse de Sadik, même jour : 1. « les deux
staff et les profs » — lu `staff`, `superStaff`, `tutor` ; pas les élèves
(stockage). 2. document neuf : oui. 3. écriture à plusieurs : oui.

**Relevé (lot 3).** `onlyoffice` sain (`/healthcheck` → `true`), 523 Mo au
repos ; mémoire disponible 7,4 Go. Découverte servie avec
`X-Forwarded-Host/Proto` → `urlsrc` en `https://office.mpstar.ma/hosting/wopi/…`.
`edit` sur docx/xlsx/pptx/pdf : `requires="locks,update"` — sans le lot 2,
aucune édition. `editnew` présent pour docx/xlsx/pptx/pdf (lot 6 : un
FileNode vide, PutFile sans verrou admis à taille 0). `doc`/`xls`/`ppt` :
`view` et `convert` seulement.

**Contradiction.** `buildWopiActionUrl` retire `<[^>]*>` ; OnlyOffice encode
ses zones facultatives en entités (`&lt;rs=DC_LLCC&amp;&gt;`), que
`parseWopiDiscovery` ne décode pas — l'URL d'édition porterait ce bruit.
Décoder les entités XML de `urlsrc` (lot 5).

**Chemin écarté.** OnlyOffice sur le réseau `socle` avec
`ALLOW_PRIVATE_IP_ADDRESS=true` pour joindre `http://azcpge:3000` : ouvre
à l'éditeur toutes les adresses privées. Les conteneurs joignent les
adresses publiques de la machine (épreuve : `azcpge` → `https://tex.mpstar.ma`,
200) : WOPISrc par `https://az.mpstar.ma`, OnlyOffice sur son réseau seul.

**À vérifier à la recette (lot 6).** Le document neuf naît vide (0 octet)
dans Files, puis s'ouvre par `editnew` ; PutFile sans verrou est admis à
taille 0 (règle WOPI). Un document abandonné avant le premier
enregistrement d'OnlyOffice resterait vide dans Files : mesurer quand
OnlyOffice écrit après `editnew`.

**Incident.** En lisant la configuration d'OnlyOffice, l'agent a affiché
`local.json` entier dans la conversation : secret JWT et clé privée WOPI
exposés (hors dépôt, hors disque). Renouvelés : `JWT_SECRET` neuf au coffre ;
la clé WOPI vit dans `/var/www/onlyoffice/Data` (`wopi_private.key`, générée
au premier démarrage si absente, volume anonyme conservé par Compose à la
recréation) → volume nommé `onlyoffice-cles` neuf, clé régénérée ; vérifié
par absence des anciens préfixes. Reste l'ancien volume anonyme (porte
l'ancienne clé), à effacer par Sadik. Règle : lire `local.json` par clé
(`jq`), jamais en entier.

**Contradiction.** Les onze extensions vues au premier démarrage ne sont
pas dans l'image (`docker run --rm … ls sdkjs-plugins` : `marketplace`,
`v1`, rien d'autre) : `PLUGINS_ENABLED=true` (défaut) les télécharge par
`documentserver-pluginsmanager.sh`. Photo Editor charge
`google-analytics.com` et `creativesdk.adobe.com` ; OCR,
`tesseract.projectnaptha.com` et `cdn.jsdelivr.net`. `PLUGINS_ENABLED=false`
+ `demarrer.sh` (boutique retirée, liste vide) : aucune extension.

**Contradiction.** Le compose disait OnlyOffice « sans réseau du socle » ;
il était sur `azcpge_default` (172.24), avec `azcpge` et `relai-push`.
Réseau `azcpge_onlyoffice`, 172.29.0.0/24.

**Relevé.** Métriques déjà éteintes (`statsd.useMetrics: false`,
`ds:metrics` STOPPED). Panneau d'administration (port 9000) : édition
commerciale seule, `/admin` → 404. Binaires `docservice`/`converter` : aucune
URL `onlyoffice|ascensio` en clair (compressés — pas une preuve, d'où le
pare-feu).

**Chemin écarté.** Réseau `internal: true` (sans sortie, sans `root`) :
Docker ne publie pas de port depuis un réseau interne seul, et un second
réseau rendrait la sortie. Retenu : DOCKER-USER, `! -d 172.29.0.0/24`,
hors ESTABLISHED/RELATED. La plateforme (`az.mpstar.ma`, adresse de la
machine) passe par INPUT, que DOCKER-USER ne voit pas.

**Chemin écarté.** Une boucle de retrait des extensions par GUID dans
`demarrer.sh` (garder « Highlight code ») : sans objet, rien n'est installé
sans téléchargement.

**Contradiction (recette, 11 oct.).** Éditeur vide dès la mise en place,
pare-feu et CSP hors de cause (CSP retirée : même effet). Console de Sadik :
`GET …/web-apps/apps/common/Analytics.js net::ERR_FAILED`, rejet par le
service worker, `page-script.js` dans la pile (extension) — un bloqueur
coupe tout `Analytics.js`, la requête n'atteint pas nginx (journal : rien),
le serveur la sert (200). RequireJS attend le module : l'éditeur ne
démarre pas. `Analytics.js` = enveloppe Google Analytics (`_gaq`, `ga.js`),
inerte sans identifiant ; la même, inlinée, dans `*/mobile/dist/js/app.js`
et `*/embed/app-all.js`. Correction dans `demarrer.sh` : alias
`analytics : 'common/Mesures'` dans les `app.js`, module inerte, adresse
GA → `analytics.invalid`, `.gz` retirés. Le préfixe de cache
(`$cache_tag`, md5 de la date à la minute, `documentserver-flush-cache.sh`)
change à chaque démarrage : le service worker (`cacheFirst`) ne ressert pas
l'ancien `app.js`.

**Relevé.** Les laissez-passer WOPI (`access_token`, 6 h) figurent en
clair dans `/var/log/nginx/access.log` (requêtes d'OnlyOffice vers
`az.mpstar.ma/api/wopi/…`) : à masquer par un `log_format` (pose `root`).

**Relevé (doc officielle).** Aucun réglage documenté ne coupe Google
Analytics : ni `editorConfig.customization`, ni `local.json` (la doc
n'offre que `plugins.disable`, `customization.macros`, chat, commentaires).
Les éditeurs principaux appellent
`Common.component.Analytics.initialize('UA-12442749-13', …)`, identifiant
d'OnlyOffice écrit en dur. L'amont l'a retiré après 9.4.0 : web-apps
`48dcc5c` « [all] removed Analytic module sources » (65 fichiers :
`Analytics.js` supprimé, alias et dépendance retirés des `app.js`,
`trackEvent` retirés des contrôleurs) — absent de l'image 9.4.0.1. Le fork
`linagora/onlyoffice-twake` reconstruit 9.4.0 avec ce commit. Notre
module inerte (`common/Mesures.js`) vaut le même effet sans reconstruire ;
à retirer de `demarrer.sh` à la première image qui porte `48dcc5c`.
