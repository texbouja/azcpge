# 2026-11-02 — Stalwart interroge le socle en vain

**Depuis le basculement de l'identité dans le socle, Stalwart appelle le
point `userinfo` du socle des milliers de fois par jour, et chaque appel
échoue** : refusé (401), ou freiné par le limiteur de débit du socle
(429). Rien ne s'en voyait à l'écran ; la base et le socle en portaient la
charge.

| | |
| --- | --- |
| Service touché | aucun écran ; le socle (point `userinfo`, limiteur de débit) et la base PostgreSQL du SIS (schéma `identite`), en charge continue ; le stockage de Stalwart, non |
| Durée | depuis le basculement de l'identité (0.15) au plus tard — les journaux conservés le montrent sans interruption depuis le 19 oct. ; repéré le 2 nov. ; refermé le 2 nov. vers 10 h 46 (heure du centre), au redémarrage de Stalwart |
| Cause | l'annuaire OIDC de Stalwart déclare un `claimName` que le jeton du socle ne porte pas, par règle : Stalwart va le chercher à `userinfo` à chaque connexion, avec un jeton que `userinfo` ne connaît pas |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

Rien, pour l'usager. Le courrier, les fichiers, le calendrier
fonctionnaient : Stalwart, faute de nom, continue sans lui.

Le journal de nginx, lui, portait une rafale continue, jour et nuit, d'un
seul appelant — le conteneur Stalwart (`Stalwart/1.0`) — sur
`/api/identite/oauth2/userinfo` :

| jour | 401 | 429 | 500 |
| --- | --- | --- | --- |
| un jour ordinaire (19–31 oct.) | 9 000 à 17 000 | 2 400 à 6 200 | 10 à 85 |
| 2 nov., avant 12 h | ~2 700 | ~500 | 5 |

**Aucune réponse 200 à Stalwart sur toute la période conservée.** Les
seules réponses 200 de ce point vont au service de discussions, qui s'en
sert légitimement.

## 2. Le diagnostic

- **Fausse piste : les jetons du navigateur.** L'incident a été cherché à
  partir d'une autre plainte — des téléversements qui échouaient sur un
  téléphone. Les renouvellements de jetons des navigateurs étaient sains :
  tous réussis, sans boucle (au plus 3 par minute pour un client), et les
  rares 401 de JMAP suivis d'un renouvellement. Les deux affaires sont
  indépendantes.
- **Fausse piste : une régression récente.** La rafale était la même avant
  et après la bascule du 1ᵉʳ nov., et avant la réorganisation du stockage
  (0.36.2). Elle remonte au-delà des journaux conservés.
- **Stalwart valide bien les jetons hors ligne.** Son journal n'a que des
  « jeton expiré » ordinaires ; JMAP répond 200. `userinfo` ne sert donc
  pas à valider.
- **Ce que dit la documentation de Stalwart** (annuaire OIDC) : quand
  `claimName` (ou `claimGroups`) est déclaré et que le JWT ne porte pas ce
  claim, *« the server calls the provider's UserInfo endpoint at every
  sign-in to obtain it »*.
- **Le jeton du socle omet `name` par règle** (`lib/identite/jeton.ts`) :
  le nom d'un compte vient de l'annuaire du SIS ; un `name` dans le jeton
  le réécrirait à chaque jeton.
- **L'annuaire de Stalwart, lu par le CLI** : `claimName = name`.
- **Le socle ne peut que refuser** : son `userinfo` est celui du fournisseur
  OAuth, qui ne connaît que les jetons qu'il a émis par son propre parcours.
  Le jeton de Stalwart, le socle le signe à part (`signJWT`), hors de ce
  parcours.

## 3. La cause

Le plan du basculement (0.15, § 9) prescrivait l'annuaire OIDC **sans
`claimName`**, pour la raison même du jeton. L'annuaire en place le porte
pourtant, à la valeur `name` — vraisemblablement la valeur par défaut de
Stalwart à la création d'un annuaire OIDC, qu'on n'a pas retirée. La
vérification de l'étape (session par jeton, identifiant gardé, admin de
secours) ne regardait pas ce champ, et rien à l'écran ne trahissait
l'écart.

Ensuite, la mécanique :

1. chaque connexion par jeton à Stalwart trouve un JWT sans `name` ;
2. Stalwart appelle `userinfo` avec ce jeton ;
3. `userinfo` ne le connaît pas : 401 ;
4. chaque appel passe aussi par le limiteur de débit du socle, qui tient
   ses compteurs **dans PostgreSQL** (`identite.rate_limit`) : une écriture par
   appel ; dans les rafales, il répond 429 ; quelques appels finissent en
   500.

**La part de l'agent.** Le basculement de 0.15 a été conduit avec l'agent ;
l'étape 9 n'a pas relu l'annuaire posé contre le plan, champ par champ.

## 4. Ce qu'on a fait

- **Lu** l'annuaire OIDC de Stalwart par le CLI, en lecture seule.
- **Le correctif**, posé par l'exploitant : vider `claimName` de
  l'annuaire —

  ```sh
  stalwart-cli update Directory <id-de-l-annuaire-oidc> --json '{"claimName": null}'
  ```

  Le nom des comptes reste celui que le SIS pose ; aucun nom ne venait de
  toute façon du jeton, puisque `userinfo` échouait.
- **Il ne prend pas effet à chaud.** L'annuaire relu par le CLI disait
  `claimName = None`, et Stalwart appelait encore `userinfo` une dizaine
  de fois par minute. Il a fallu **redémarrer Stalwart** — ce que le plan
  0.15 notait déjà pour tout réglage de l'annuaire.
- **La vérification**, au journal de nginx : dans les sept minutes qui
  suivent le redémarrage, **aucun appel** à `userinfo`, de Stalwart ni de
  personne ; JMAP répond 200 sans un refus.

## 5. Ce qui reste ouvert

- **Les 500 de `userinfo`** : vraisemblablement des écritures concurrentes
  du limiteur sur une même clé ; ils disparaissent avec la rafale. Rien à
  corriger tant qu'ils ne reviennent pas.
- **Le limiteur garde ses compteurs dans PostgreSQL** : une écriture par
  requête sur les routes d'identité. Sans la rafale, la charge redevient
  celle des usagers ; c'est un choix (lot 12 de 0.15), pas un défaut.
- **La leçon pour toute pose d'annuaire OIDC** : relire l'objet posé, champ
  par champ, contre le plan. Une valeur par défaut que le plan a écartée
  ne se voit pas à l'usage.
