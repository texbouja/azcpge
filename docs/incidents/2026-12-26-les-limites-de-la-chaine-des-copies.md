# 2026-12-26 — Les limites de la chaîne des copies

**Des copies scannées refusées sans cause dite, ou acceptées mais
inutilisables : quatre fois en cinq jours, une borne de la chaîne qui va
du navigateur du correcteur à la copie corrigée l'a arrêtée.**

Ce rapport rassemble ces bornes en un seul endroit, avec la manière dont
chacune s'est montrée, ce qui a été levé, et ce qui ne l'a pas été. Il
s'adresse à qui exploite la correction des copies (chantier 0.99) sur ce
socle **ou sur un autre déploiement** : les valeurs ci-dessous sont
celles d'az au 26 déc. 2026 ; un autre centre en a d'autres, mais la même
chaîne, et les mêmes pièges.

| | |
| --- | --- |
| Service touché | le dépôt des copies dans un DS d'espace commun (*Importer des copies*, *Remplacer le scan*), les envois de *Files*, la correction elle-même |
| Durée | du 22 au 26 déc. 2026, quatre épisodes |
| Cause commune | chaque maillon a sa propre borne, posée pour d'autres usages que des scans de copies ; aucune n'avait été mesurée contre un vrai scan |
| Données perdues | deux scans tronqués (22 déc.), redéposés ; aucune autre |

---

## 1. La chaîne, et ses bornes

Un scan parcourt, dans l'ordre :

| # | Maillon | Borne | Valeur à az | Ce qui se voit quand elle mord |
| --- | --- | --- | --- | --- |
| 1 | la fenêtre d'import (`components/lms/import-de-copies.tsx`) | taille d'un fichier | **150 Mio** (50 avant le 26 déc.) | « plus de 150 Mo » sur la ligne ; **rien n'arrive au serveur** |
| 2 | nginx, `client_max_body_size` | taille d'une requête | 50 Mo pour le site, **150 Mo sur la seule route des copies** (lot 12, voir § 5) | 413 ; la fenêtre dit « plus de 150 Mo » |
| 3 | nginx, `proxy_read_timeout` | durée de la réponse | 300 s (`snippets/proxy-common.conf`) | 504 pendant l'allègement |
| 4 | Next.js, `experimental.proxyClientMaxBodySize` (`next.config.ts`) | corps gardé en mémoire par `proxy.ts`, **pour toute requête**, routes d'API comprises | **150 Mo** (10 Mo par défaut ; 50 Mo du 22 au 26 déc.) | **le corps est tronqué sans erreur** à la borne |
| 5 | la route de dépôt (`app/api/lms/publications/[id]/copies/route.ts`) | taille reçue | **150 Mio** | 413 `trop_lourd` |
| 6 | l'allègement (`lib/lms/optimiser-pdf.ts`, Ghostscript) | durée | 180 s | refus « PDF illisible » |
| 7 | le budget des copies (`quota_copies_octets`, console *Limits*) | poids de toutes les copies du centre, allégées | réglé par l'administrateur ; nul = aucun | « budget des copies épuisé » |
| 8 | Stalwart, `maxSizeUpload` | taille d'un blob | 50 000 000 octets (≈ 47,7 Mio) | refus de l'envoi |
| 9 | Stalwart, `Jmap.uploadQuota` / `uploadTtl` | **total des envois d'un compte sur l'heure** | **2 Go / h** (50 Mo / h par défaut) | 429 ; « trop d'envois en une heure » |
| 10 | le moteur de correction (`scripts/correction/copie.sh`) | forme de la copie corrigée | la note globale cherchée dans toute la copie | la copie reste « sans état » |

Deux propriétés de cette chaîne expliquent presque tous les épisodes :

- **Le scan reçu n'est pas celui qu'on garde.** Un livret de 30 pages
  pèse de 12 à 35 Mo tel que le correcteur l'envoie, de 2 à 5 Mo une fois
  allégé (images à 150 ppi, JPEG qualité 75). Les maillons 1 à 6 voient le
  premier ; les maillons 7 à 9, le second.
- **Tous les dépôts passent par un seul compte**, celui des tâches : le
  correcteur dépose, mais c'est lui qui écrit dans le dossier `Copies`. Une
  borne *par compte* (maillon 9) est donc une borne *pour tout le centre*.

## 2. Épisode 1 — 22 déc. : les envois de plus de 10 Mo tronqués

Rapport à part : [`2026-12-22-les-envois-de-plus-de-10-mo-tronques.md`](2026-12-22-les-envois-de-plus-de-10-mo-tronques.md).
En résumé : deux scans de 10,4 Mo déposés dans *Files* se disaient
reçus et ne s'ouvraient pas. Next.js garde en mémoire le corps de toute
requête qui traverse `proxy.ts` et n'en transmet que les 10 premiers Mo,
**sans erreur** (maillon 4). Stalwart et nginx, soupçonnés d'abord, ont
été écartés : le premier annonce 50 Mo, le second aurait refusé, non
tronqué. Levée : `proxyClientMaxBodySize: "50mb"`.

**À retenir pour tout déploiement** : cette borne s'applique à *toutes*
les requêtes, et elle tronque au lieu de refuser. C'est la seule de la
chaîne qui ne se signale pas.

## 3. Épisode 2 — 22 et 23 déc. : le quatrième scan refusé

**Ce qui se voyait.** Un correcteur dépose trois scans dans ses *Files*
(37 Mo en tout), puis le quatrième et tous les suivants sont refusés —
même après un changement de réseau.

**Le diagnostic.** La taille d'un fichier (maillon 8) était sous la
borne ; le réseau, écarté par le changement. Stalwart borne en fait le
**total des envois d'un compte sur l'heure** (`Jmap.uploadQuota`, 50 Mo
par défaut, sur `uploadTtl`, 1 h), et répond 429 au-delà. La borne suit
le compte, non la connexion.

**Pourquoi c'était plus grave que ce qu'on voyait.** Dans la publication
d'un DS, tous les dépôts *et* toutes les copies corrigées passent par le
compte des tâches (§ 1) : une dizaine de copies par heure aurait suffi à
arrêter le centre entier.

**Ce qu'on a fait.** La limite relevée à **2 Go par heure** (décision de
Sadik), par le CLI de Stalwart (`update Jmap`, puis l'action
`ReloadSettings` — sans elle, rien ne s'applique). La taille d'un fichier
reste à 50 Mo. Un 429 de Stalwart devient à l'import « trop d'envois en
une heure » (`CopieRefusee('trop_d_envois')`), au lieu d'une erreur sans
cause (commit `3ea647e4d`).

## 4. Épisode 3 — 23 déc. : des copies que rien ne bornait

Ce n'est pas une borne qui a mordu, mais une borne **absente** : le quota
d'un auteur ne mesure, d'une publication d'espace, que ses pièces —
jamais son dossier `Copies`. Les scans et les copies corrigées
échappaient à toute limite. Plutôt que de grever le quota du correcteur
qui dépose pour tous, les copies ont reçu un **budget du centre**
(maillon 7, migration 0218), réglé dans la console, mesuré en base sur le
poids **allégé** de chaque fichier. Les copies d'un devoir s'y suppriment
par intention, par l'administrateur.

**À retenir** : sur un nouveau déploiement, ce budget est nul tant qu'on
ne le pose pas — et nul veut dire *aucune limite*.

## 5. Épisode 4 — 26 déc. : le scan de deux livrets refusé

**Ce qui se voyait.** Un correcteur signale qu'une de ses copies est
refusée ; l'élève a composé sur deux livrets.

**Le diagnostic.**

1. **Les journaux du conteneur et de nginx** : aucune requête refusée sur
   la route des copies ; les dix-huit dépôts du correcteur sont tous en
   200. Écarté — et c'est la piste qui fait perdre du temps : **un refus
   de la fenêtre d'import ne laisse aucune trace au serveur.**
2. **La fenêtre d'import** écarte tout PDF de plus de 50 Mo *avant
   l'envoi* (maillon 1). Les dix-huit scans du correcteur pesaient de
   12,0 à 35,2 Mo tels que reçus, de 1,8 à 4,9 Mo allégés : deux livrets
   dépassent 50 Mo à l'envoi, et en garderaient moins de 10.
3. Les maillons 2, 4 et 5 portaient la même borne de 50 Mo ; le
   maillon 3 (300 s) suffit déjà ; le maillon 8 ne voit que le PDF
   allégé.

**La cause.** Le lot 6 avait borné un dépôt à une requête de 50 Mo, « la
borne de nginx et de Stalwart », sans mesurer un scan réel : c'est une
erreur de l'agent. La borne de Stalwart porte sur ce qu'on garde, celle
de l'envoi sur ce que le correcteur produit — deux grandeurs qui diffèrent
d'un facteur sept.

**Ce qu'on a fait** (lot 12, commit `d7d052656`, en ligne le 26 déc.).
La borne de l'envoi passe à **150 Mio** dans la fenêtre, la route et le
proxy de Next ; nginx l'ouvre **sur la seule route des copies**, le reste
du site garde 50 Mo :

```nginx
    # Le dépôt des copies (0.99, lot 12) : un scan de deux livrets dépasse 50 Mo ; le socle l'allège.
    location ~ ^/api/lms/publications/[^/]+/copies$ {
        client_max_body_size 150m;
        proxy_pass http://127.0.0.1:3095;
        include /etc/nginx/snippets/proxy-common.conf;
    }
```

Relever `proxyClientMaxBodySize` à 150 Mo vaut pour toute requête, le
relais JMAP compris ; c'est sans danger tant que nginx borne les autres
routes à 50 Mo **avant** Next. Un déploiement qui ouvrirait nginx plus
largement rouvrirait le maillon 8 au relais.

**L'épreuve.** Un corps de 60 Mo, sans session, envoyé à la route des
copies et à une autre route d'API : la première doit répondre **401**
(nginx l'a laissé passer, le socle refuse l'anonyme), la seconde **413**
(nginx). Les deux répondaient 413 après le premier rechargement de nginx :
le bloc n'était pas encore dans le fichier.

## 6. Le même jour : la fiche de deux pages

Une borne du moteur, non de la plateforme, mais du même genre : posée par
hypothèse, jamais mesurée. Le dernier contrôle de `copie.sh` cherchait la
note globale sur la **première page** de la copie corrigée. Le DS 4 de
MPSI compte 48 questions : sa fiche en tient deux, la note tombe sur la
seconde, et sous `set -o pipefail` le `grep` vide arrêtait le script
**sans écrire d'état** — cinq copies corrigées et contrôlées restaient
« sans état ». Levée : la note se cherche dans toute la copie, une note
introuvable est un refus dit, et une copie prête mais pas posée se pose au
passage suivant sans être recorrigée (une correction coûte, la poser ne
coûte rien).

**À retenir** : sous `pipefail`, tout `grep` qui peut ne rien trouver
doit avoir son `|| true` et un refus explicite après lui.

## 7. Ce qui reste ouvert

- ~~Le bloc nginx du lot 12~~ : posé à az le 26 déc. ; l'épreuve (§ 5)
  rend 401 sur la route des copies, 413 ailleurs. Sur un autre
  déploiement, tant qu'il manque, un scan entre 50 et 150 Mo reçoit 413
  de nginx et la fenêtre dit « plus de 150 Mo » — un message faux.
- **L'allègement d'un scan de 150 Mo n'a pas été mesuré** (maillon 6,
  180 s). Un scan de deux livrets (≈ 70 Mo) est l'épreuve à faire en
  premier ; un dépassement se dirait « PDF illisible », ce qui égarerait.
- **Un PDF qui ne s'allège pas** (déjà léger, ou vectoriel) et pèse plus
  de 47,7 Mio franchit les maillons 1 à 6 et bute sur `maxSizeUpload`
  (maillon 8). Aucun scan réel ne s'en est approché ; le message serait
  « Indisponible pour l'instant ».
- **2 Go par heure** (maillon 9) : par la publication, Stalwart ne reçoit
  que le scan allégé et la copie corrigée, une dizaine de Mo par copie —
  environ deux cents copies par heure, pour tout le centre. Par *Files*,
  le scan part **brut** (jusqu'à 35 Mo un livret) : le compte du
  correcteur s'épuise bien plus vite.
- **Les bornes d'un autre déploiement** sont à relever maillon par maillon
  sur le tableau du § 1, avec un vrai scan de deux livrets, avant le
  premier DS — c'est ce qui a manqué ici.
