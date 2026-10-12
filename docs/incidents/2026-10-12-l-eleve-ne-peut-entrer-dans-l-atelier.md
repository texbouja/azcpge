# 2026-10-12 — L'élève ne peut entrer dans l'atelier

**Le premier élève accordé à l'atelier LaTeX tombait sur une erreur** à la
connexion : Overleaf rendait 500 au retour du socle, à chaque essai.

| | |
| --- | --- |
| Service touché | l'entrée dans l'atelier LaTeX (`tex.<domaine>`) par le socle, pour tout compte autre que le premier lié |
| Durée | du premier essai de l'élève (21 h 58) à la correction (22 h 24) ; latente depuis 0.15 (2 oct.) |
| Cause | Overleaf lisait l'identifiant de l'utilisateur dans un champ que son profil OIDC ne porte pas (`sub`) : chaque liaison s'écrivait avec un identifiant nul, et l'index unique n'en admet qu'une |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

L'élève, accordé à 21 h 33, avait reçu son courrier ; son compte Overleaf
existait. Il cliquait « Se connecter », passait par le socle, et revenait
sur une page d'erreur. Six essais entre 21 h 58 et 22 h 18.

## 2. Le diagnostic

- **Le socle** : `authorize` rendait 302 vers Overleaf, code compris — la
  réserve d'accès laissait passer l'élève. Ce n'était pas le socle.
- **Overleaf** : `/oidc/login/callback` → 500, sans rien dans ses journaux.
- **La base d'Overleaf** : le compte de l'élève, créé d'avance, ne portait
  aucune liaison. Le seul compte lié (celui de l'exploitant) l'était avec
  `externalUserId: null`.
- **Le code du module OIDC** : l'identifiant se lit `profile[attUserId]`,
  et `attUserId` vient de `OVERLEAF_OIDC_USER_ID_FIELD`, posé à `sub`
  (0.15 § 7). Or `passport-openidconnect` range la revendication `sub` dans
  `profile.id` ; `profile.sub` n'existe pas.

D'où la mécanique : la connexion par identifiant échoue (identifiant nul),
le module retrouve le compte par son adresse, puis le lie sous
`(null, oidc)`. L'index unique `thirdPartyIdentifiers.externalUserId +
providerId` tient déjà ce couple pour l'exploitant : **E11000, 500.**

Le défaut ne s'était pas vu : depuis 0.15, l'exploitant était le seul à
entrer dans l'atelier — son compte se re-liait à chaque connexion (d'où ses
courriers « account linked / no longer linked » répétés). Le premier
compte suivant, professeur ou élève, devait tomber.

**Piste écartée** : le compte créé d'avance par la machine (0.07.1, lot 4)
— adresse non confirmée, compte sans liaison. Le module confirme l'adresse
et lie le compte lui-même ; c'est la liaison qui échouait, pas le compte.

## 3. Ce qui a été fait

`OVERLEAF_OIDC_USER_ID_FIELD=id` dans l'environnement d'Overleaf (le
coffre), conteneur recréé. Aucune écriture dans la base d'Overleaf : à sa
prochaine connexion, la liaison nulle de l'exploitant se remplace d'elle-même
(le module efface la liaison du fournisseur et la repose), et celle de
l'élève s'écrit sous son vrai identifiant.

## 4. Ce qu'on en retient

- **Un identifiant nul passe partout sauf dans un index unique** : le
  premier usager essuie les plâtres sans les voir, le second tombe. Une
  liaison s'éprouve avec **deux** comptes.
- Le nom d'un champ OIDC se lit dans le code qui construit le profil, pas
  dans la spécification : `passport-openidconnect` traduit `sub` en `id`.

## 5. La part de l'agent

Le plan de 0.15 a posé `sub` sans l'éprouver avec un second compte, et la
recette de 0.07.1 a laissé « l'entrée de l'élève » non éprouvée, à constater
avec le premier élève réel — qui l'a constatée à sa place.

## 6. Ce qui reste ouvert

1. Constater l'entrée de l'élève, et la liaison de l'exploitant réécrite à
   sa prochaine connexion (`externalUserId` non nul).
