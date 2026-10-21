# Journal — 0.80

## 21 oct. 2026

**Question — nominatif ou par population.** Réponse (Sadik) : par personne,
pseudonyme. Umami reçoit un identifiant opaque (`distinct id`), jamais nom
ni adresse ; le socle résout les noms dans l'écran Audimat.

**Chemin écarté — le script de suivi d'Umami (`script.js`).** Coupé par les
listes de blocage (règle « aucun mouchard », mémoire 0.50 : un nom que le
bloqueur coupe casse l'usage) ; il exigerait aussi d'exposer Umami au
navigateur. Le socle poste l'écran à sa propre route, qui relaie vers
`POST /api/send` d'Umami sur le réseau interne (User-Agent et IP du client
transmis : Umami fait ses sessions de leur empreinte).

**Chemin écarté — un outil maison.** Consigne de Sadik : une dépendance si
possible. Umami 3.4.0 suffit : PostgreSQL seul, API `stats`, `metrics`
(`type=path`, `distinctId`), `pageviews` par unité, filtres `path` et
`distinctId`, `timezone` en paramètre.

**Chemin écarté — Plausible, Matomo.** Plausible CE exige ClickHouse ;
Matomo, PHP et MySQL. Umami tient dans le PostgreSQL déjà posé.

**Question — durée de conservation.** Réponse (Sadik) : 25 mois, pour
comparer deux années consécutives. Umami n'a pas de rétention : une tâche
du socle effacera au-delà.

**Contradiction — la base dans `sis-db`.** Le plan la mettait dans le
PostgreSQL du SIS ; `sis-db` est sur `socle` et `sis_default`, réseaux non
`internal`, et vit dans un autre compose (`infra/sis`). Umami a sa base à
lui (`audimat-db`, même image épinglée), seuls sur le réseau `audimat`
(`internal: true`), que le socle rejoint. Sortie éprouvée impossible depuis
`audimat` : `EAI_AGAIN` par nom, `ENETUNREACH` par adresse.

**Fouille de l'image 3.4.0.** Appels à la maison : `api.umami.is/v1/telemetry`
(`scripts/telemetry.js`, coupé par `DISABLE_TELEMETRY`), `api.umami.is/v1/updates`
et le pixel `i.umami.is/a.png` (tableau de bord seulement, jamais ouvert),
`icons.duckduckgo.com` (coupé par `PRIVATE_MODE`). GeoLite2 livré dans
l'image (`geo/`), rien téléchargé. Le réseau fermé double ces coupures.

**Pose.** Compte `admin`/`umami` d'origine : mot de passe remplacé (ancien
refusé, 401). Site « Plateforme » ; le socle lit par une clé d'API
(`/api/me/api-keys`), qu'Umami interdit sur `/api/auth`, `/api/users`,
`/api/me/password`, `/api/me/api-keys`.

**Chemin écarté — l'épreuve mensuelle sur `audimat.sql`.** La nuit le vide
et l'envoie au loin avec le reste ; l'épreuve de restauration ne le
recharge pas : des statistiques perdues ne bloquent pas le centre.

**Contradiction — Umami écarte les navigateurs sans tête.** `HeadlessChrome`
reçoit `{"beep":"boop"}` et rien n'est noté (filtre de robots, désactivable
par `DISABLE_BOT_CHECK`, laissé actif). Une recette Playwright doit poser un
`userAgent` ordinaire.

**Contradiction — un rôle de recette se copie dans Stalwart.** Pour voir
l'Audimat, `recette.scolarite@` a reçu `superStaff` le temps de la recette.
À la connexion, le socle en ligne a copié ce rôle dans Stalwart
(`roles_copies`) ; le retour à `staff` par `identite-roles.ts poser` depuis
la machine ne recopie pas (`TACHES_COMPTE` absent hors du conteneur).
Rétablir, puis **se reconnecter une fois** : la connexion recopie. Vérifier
`roles_copies = role`.

**Fait — `/api/websites/:id/pageviews`.** Les tranches sont étiquetées en
heure murale du `timezone` demandé, suivies d'un `Z` sans valeur ; seules les
tranches non vides sont rendues. Un seul filtre `path` par requête : partie
et écran se composent en une expression (`filtreDeChemin`).
