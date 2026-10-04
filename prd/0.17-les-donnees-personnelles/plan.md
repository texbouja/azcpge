# 0.17 — Les données personnelles

Le cinquième chantier de l'ordre de 0.40 (plan 0.40, § 8). Il reprend les
constats **E1, E2, E4, E5** et **J1** du relevé
(`prd/0.40-audits-avant-prod/releve.md`). E3 est tranché et reste hors du
chantier (§ 5).

## 1. Tranché

- **E3 (Sadik, 3 oct.)** — les données se gardent autant que nécessaire ;
  pas urgent ; au besoin, une opération manuelle de la direction.
- **Les élèves sont adultes (Sadik, 4 oct.)** — les classes préparatoires
  sont un cursus post-bac. Le relevé (E1) parlait d'« élèves mineurs pour
  une part » : c'est faux.

## 2. Ce qui existe (relevé du 4 oct.)

- **E1 — la politique de confidentialité** existe :
  `https://mpstar.ma/confidentialite.html`, réécrite le 4 oct. (elle
  distingue les membres du centre et les visiteurs). L'écran de connexion
  n'y renvoie pas : `LOGIN_PRIVACY_POLICY_URL` n'est pas posée
  (`loginPrivacyPolicyUrl` vide).
- **E2 — la traduction** d'un courrier (`/api/translate`) part chez MyMemory
  (`api.mymemory.translated.net`) : aucun moteur à nous n'est posé
  (`LIBRETRANSLATE_URL`). Le texte du courrier quitte le centre.
- **E4 — les journaux des conteneurs** : seul Stalwart les fait tourner
  (5 × 10 Mo). Ceux du socle (`azcpge`), du relais (`relai-push`), de la
  base (`sis-db`) et d'Overleaf (trois conteneurs) grossissent sans fin.
  Leurs fichiers compose sont dans le dépôt (`docker-compose.deploy.yml`,
  `infra/sis/docker-compose.yaml`) ou sous `deploy`
  (`/opt/overleaf/docker-compose.yaml`) : rien n'exige `root`.
- **E5 et J1 — les icônes des expéditeurs** : `/api/favicon` répond **sans
  session** (200), et fait interroger `icons.duckduckgo.com` pour le
  domaine de chaque correspondant. Le réglage `senderFavicons` (Paramètres)
  vaut vrai par défaut.

## 3. Le modèle

### 3.1 E1 — la politique, liée à la connexion

`LOGIN_PRIVACY_POLICY_URL=https://mpstar.ma/confidentialite.html`, dans
l'environnement du socle : l'écran de connexion la montre. Sa relecture au
regard de ce que le socle tient vraiment (§ 2) fait partie du lot.

### 3.2 E2 — la traduction

Aucun texte de courrier ne part chez un tiers : la traduction se ferme, au
serveur comme à l'écran (§ 6, point 1).

### 3.3 E4 — la rotation des journaux

Les mêmes bornes que Stalwart — 5 fichiers de 10 Mo par conteneur — posées
dans chaque fichier compose ; chaque conteneur se recrée une fois pour les
prendre.

### 3.4 E5 et J1 — les icônes

`/api/favicon` exige la session du socle (J1), et n'interroge plus
personne : l'avatar d'un expéditeur montre ses initiales (§ 6, point 2).

## 4. Les lots

1. **E1** — la politique liée ; relue.
2. **E2** — la traduction (§ 6, point 1).
3. **E4** — la rotation, conteneur par conteneur.
4. **E5 et J1** — la session exigée ; les icônes (§ 6, point 2).
5. **Recette** — la connexion qui montre la politique, sur poste et
   téléphone ; un courrier qu'on ne peut plus envoyer traduire ailleurs ;
   les journaux bornés ; l'icône refusée sans session.

## 5. Ce que le chantier ne fait pas

- **E3** — la durée de conservation : tranché, pas urgent, opération
  manuelle au besoin.
- La déclaration du traitement auprès de la CNDP (loi 09-08) est une
  démarche du centre, non un travail de code.

## 6. Tranché (Sadik, 4 oct.)

1. **La traduction se ferme.** Le public du centre est francophone ;
   l'anglais et l'arabe y sont des matières, pas des langues de travail.
2. **Les icônes des expéditeurs ne viennent plus de DuckDuckGo** : l'avatar
   montre les initiales, et le domaine d'aucun correspondant ne sort.

## 7. La clôture (4 oct.)

Éprouvé en ligne après la bascule : l'écran de connexion montre *Politique
de confidentialité* sur poste et téléphone, et le lien mène à la page du
centre ; `/api/favicon` rend 404, avec ou sans session ; `/api/translate`
refuse sans session et se ferme avec elle (essai de route). Les six
conteneurs (socle, relais, base, Overleaf et ses deux services) tournent
leurs journaux, à cinq fichiers de 10 Mo.
