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
