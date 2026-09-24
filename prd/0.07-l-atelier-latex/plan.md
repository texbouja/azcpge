# 0.07 — L'atelier LaTeX

`tex.mpstar.ma` rend un 502 depuis le gel du 9 septembre. L'atelier (Overleaf
CE étendu, fork `yu-i-i/overleaf-cep`) est intact — image, projets, TeX Live du
centre — mais il faisait entrer ses utilisateurs par le courtier
`login.mpstar.ma`, qui n'existe plus. Ce chantier le remet debout **avec sa
propre porte** : des comptes à lui, des mots de passe à lui, et personne d'autre
que les professeurs.

## 1. Ce qui existe — relevé le 24 sept.

| | état |
| --- | --- |
| conteneurs `atelier`, `atelier-mongo`, `atelier-redis` | arrêtés depuis le 17 sept., image `sharelatex/sharelatex:ext-ce` présente |
| données | `/opt/atelier/donnees`, image disque montée au démarrage (`fstab`) — intactes |
| vhost `tex.mpstar.ma` | en place, vers `127.0.0.1:3100` ; certificat valable jusqu'au **9 déc. 2026** |
| TeX Live | `texlive/mpstar:TL2026`, avec le kit `azkit` du centre |
| comptes de l'atelier | **deux** : `boujaida.sadik` (tes 2 projets) et `texadmin` (administrateur, aucun projet) |
| entrée | par le courtier (OIDC) — **mort**. Aucun des deux comptes n'a de mot de passe local |

## 2. Qui entre

**Les comptes Stalwart qui portent le rôle `tutor`, et eux seuls.** Aujourd'hui
33 professeurs (plus `recette-totp`, compte d'épreuve, **exclu**).

*`tutor` est un **rôle** dans Stalwart, pas un groupe : aucun groupe de ce nom
n'existe. C'est bien le même ensemble — les personnes qui enseignent.*

- **Les inscriptions sont fermées.** Le fork ouvre une page « S'inscrire »
  *par défaut* dès qu'on quitte l'authentification externe : elle est fermée
  explicitement. *(Pas de 404 à attendre : l'atelier renvoie toute adresse
  inconnue vers la connexion. `/register` s'y comporte donc comme une adresse
  qui n'existe pas, et la page de connexion n'offre plus de lien pour
  s'inscrire.)*
- **Le courtier disparaît de la configuration**, en une fois : pas de bouton
  « Se connecter avec… » qui mènerait à une page morte. Basculement, pas
  coexistence.
- L'adresse du compte est l'identifiant : `nom.prenom@mpstar.ma`, comme au
  courrier.

**À savoir** : les compilations tournent dans des bacs à sable qui touchent au
démon Docker de la machine (décision du 10 sept.). Ce risque était accepté pour
un groupe choisi à la main ; il s'étend maintenant à tous les professeurs.

## 3. Les mots de passe

### Ce que Stalwart peut donner, et ce qu'il ne donne pas

Stalwart **ne rend jamais un mot de passe**, même à l'administrateur, pas même
sous forme chiffrée (il répond `****`). « Le même mot de passe que Stalwart »
ne peut donc vouloir dire qu'une chose : **celui que nous connaissons déjà en
clair**, dans le coffre.

| cas | combien | le mot de passe de l'atelier |
| --- | --- | --- |
| actif dans Stalwart, mot de passe dans le coffre | 1 — toi | le même que Stalwart |
| actif dans Stalwart, mot de passe **inconnu de nous** | 1 — `taibi.mimoun` | trousseau (§ 8) |
| pas encore actif dans Stalwart | 31 | tiré au hasard, rangé au trousseau |

### Le trousseau

le coffre, lisible par toi seul, **un fichier par compte**,
comme le coffre. C'est là que tu lis ce que tu communiques à chacun.

**Un mot de passe du trousseau meurt au premier changement.** Dès qu'un
professeur a changé le sien, l'entrée n'ouvre plus rien : l'outil la
constate et la détruit, comme la règle de le coffre le veut (une version
périmée ne protège personne).

Le mot de passe tiré au hasard respecte les règles de l'atelier : au moins
8 caractères et au plus 72, sans reprendre le nom de l'adresse.

### Après la première connexion

Chacun change son mot de passe depuis *Paramètres du compte*, comme il
l'entend. Le mot de passe de l'atelier et celui du courrier **vivent ensuite
chacun leur vie** : changer l'un ne change pas l'autre.

**Mot de passe oublié** : l'atelier n'envoie pas de courrier. Le lien
« mot de passe oublié » est donc sans effet, et c'est l'administrateur qui
repose un mot de passe neuf (trousseau, puis autre canal).

## 4. L'administration

- **Toi**, administrateur de l'atelier, sur ton compte de professeur.
- **`texadmin` est supprimé** : il n'était qu'un contournement du courtier, il
  n'a aucun projet et n'est pas un professeur. Son mot de passe noté dans
  `/opt/atelier/COMPTES.md` n'ouvre plus rien et part avec lui.

## 5. Les arrivées et les départs

Un seul outil, **rejouable** (`scripts/atelier-comptes.mjs`) : il lit la liste
des `tutor` dans Stalwart, crée dans l'atelier ce qui manque, et rend compte.

- **arrivée** (un nouveau `tutor`) : compte créé, mot de passe au trousseau ;
- **départ** (un compte de l'atelier qui n'est plus `tutor`) : **signalé, pas
  supprimé**. Supprimer un compte emporte ses projets : c'est ta décision
  (§ 8).

## 6. Les secrets suivent la règle d'azcpge

L'atelier devient un service d'azcpge : son environnement quitte
`/opt/atelier/.env` pour **le coffre**, lu par le conteneur
comme `azcpge.env`. Il y perd tout ce qui concernait le courtier (le secret
client OIDC notamment). Les trois copies `.env*` de `/opt/atelier` et
`COMPTES.md` sont détruites. `LISEZMOI.md` gagne les deux lignes nouvelles.

## 7. Les lots

| Lot | ce qui se montre |
| --- | --- |
| **1 — la porte** | environnement déplacé, courtier retiré, inscriptions fermées, atelier redémarré. `/login` montre un formulaire nu, `/register` renvoie à la connexion comme une adresse inexistante, tes deux projets sont là |
| **2 — les comptes** | l'outil, puis son premier passage : 33 comptes, toi administrateur, `texadmin` supprimé. Épreuve : une connexion avec le mot de passe Stalwart, une avec un mot de passe du trousseau, un refus pour une adresse d'élève |
| **3 — la relève** | l'outil rejoué : rien à créer, aucun doublon ; une entrée de trousseau dont le mot de passe a changé est détruite. Page de connexion vérifiée sur un téléphone |

Aucun `root` n'est nécessaire : tout passe par `deploy` (conteneurs) et
`ubuntu` (secrets).

## 8. Tranché le 24 sept.

1. **`taibi.mimoun`** : au trousseau, comme les 31 autres.
2. **Les départs** : signalés par l'outil, jamais supprimés.
3. **`texadmin`** : supprimé ; tu administres l'atelier sur ton compte.

## 9. État — 24 sept. 2026

**Livré.** `tex.mpstar.ma` répond de nouveau ; on y entre par un formulaire
nu, sans inscription ni courtier. Les 33 professeurs ont leur compte ; toi,
avec ton mot de passe du courrier, et administrateur ; les 32 autres, avec
le mot de passe du trousseau le coffre, à leur communiquer.

**Rejouer l'outil** après toute arrivée d'un professeur :

    set -a; . le coffre; set +a
    export STALWART_URL=https://mail.mpstar.ma STALWART_USER=admin@mpstar.ma \
           STALWART_PASSWORD="$le mot de passe d'administration de Stalwart"
    node scripts/atelier-comptes.mjs              # à blanc
    node scripts/atelier-comptes.mjs --appliquer

**Ce qui a différé du plan.** `/register` ne rend pas 404 : l'atelier renvoie
toute adresse inconnue à la connexion (§ 2). L'outil est en `.mjs`, pas `.sh`.
`atelier.env` est lisible par `deploy` par une ACL, faute de pouvoir lui
donner le groupe sans `root`.

**Deux restes visibles, hors de ce chantier** : le lien « Mot de passe
oublié ? » reste affiché mais n'envoie rien, et le bouton de connexion se lit
« Identifiant ». Les deux viennent d'Overleaf.
