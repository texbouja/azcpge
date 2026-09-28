# 0.10.1 — Journal

## 28 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** 143 Go occupés, 13 Go de plus en quelques
heures ; en production, le développement et ses reliquats provoqueraient
des incidents graves. Un rapport d'incident, et un chantier hors
développement pour inspecter les causes et mettre en place une stratégie.

**Tranché sans question — le numéro.** `0.10` a ouvert l'infrastructure ;
ce chantier en est la suite directe, non prévue : `0.10.1`
(`prd/README.md`, troisième segment).

**Relevé.** 128 Go sur 143 sont de Docker : 96,9 Go de cache de
construction (95,2 récupérables), 57 images orphelines de l'application.
Les sauvegardes de la base (`.build/sauvegardes-sis/`, 67 fichiers) entrent
dans le contexte de chaque construction et dans son cache ; pas dans
l'image finale (vérifié).

**Question → réponse (Sadik).** `mount` montre un grand nombre d'entrées
`overlay`. **Relevé** : six montages `overlay`, un par conteneur en marche,
sur 37 montages en tout ; aucun reliquat. Chaque ligne énumère les couches
de son image (786 à 3 332 caractères) et s'enroule sur des dizaines de
lignes à l'écran — `mount | grep -c overlay` donne le vrai compte. Pendant
une construction, BuildKit en monte d'autres, temporaires. Le chemin
`/var/lib/docker/rootfs/overlayfs` dit que Docker range ses images par
containerd : ce que la purge du lot 1 en attend se vérifie avant de purger.

**Question → réponse (Sadik).** 1. La purge : « pas de pitié ». 2. Plafond
du cache : 10 Go. 3. « Volume » : pas au sens LVM — au sens des **volumes
nommés Docker** ; les sauvegardes auront le leur (lot 4).

**Relevé — lot 1.** `.dockerignore` exclut `.build/*` sauf `typst`. Purge
(`builder prune -af`, `image prune -f`, 1 min 42) : **144 Go → 47 Go
occupés**, cache 98,4 Go → 1,7 Go (9 entrées en usage), 71 images → 13.
Gardées sans pitié mais sans casse : les images en service, et TeX Live
(l'atelier compile avec elle).

**Relevé — lot 4.** `scripts/sauvegarder-sis.sh` : `pg_dump` de postgres:16
dans un conteneur jetable sur `sis_default`, vers le volume nommé
`sis-sauvegardes` ; mot de passe par l'environnement. Épreuve : la
sauvegarde restaurée dans un PostgreSQL jetable rend 230 personnes et 77
cohortes, comme la base. Les 67 anciennes (65 `.sql`, 2 `.json` de reprise)
passées au volume, identiques octet pour octet (`cmp`), puis effacées de
`.build/`.

**Tranché sans question.** Les 30 plus récentes restent (`.sql` à la
racine du volume) ; `reprises/` n'est pas élagué. Pas de repli silencieux :
si le volume échoue, la migration s'arrête ; `SIS_SAUVEGARDES=<dossier>`
garde l'ancienne voie, explicitement.

**Relevé — lot 2, sur trois bascules.** Disque stable à 51 Go, cache stable
à 6,0 Go (plafond 10 Go). Une anomalie apparente : le conteneur tournait sur
une image ni `latest` ni `prev`. **Contradiction avec ce qu'on croyait** :
avec le magasin containerd (Docker 29), l'identifiant d'une image est celui
de son index OCI, qui porte des attestations horodatées ; trois
constructions au contenu identique (mêmes couches, même configuration —
vérifié) ont trois identifiants. Compose compare la configuration, pas
l'index : il n'avait rien à recréer, le conteneur portait déjà le contenu
de `latest`. Aucune panne. Le ménage efface donc toute image sans nom
qu'aucun conteneur n'utilise, plutôt que la seule ancienne `prev`.

## 28 sept. 2026 — lot 5, l'alerte

**Question → réponse (Sadik).** Lot 3 laissé de côté. L'alerte, le plus
indépendante possible du socle ; le nettoyage par un script shell. Canal :
**ntfy** ; ménage sûr **automatique à 85 %**, profond à la main ; la
sentinelle de Stalwart passe au **même canal**.

**Contradiction — la sentinelle n'alertait personne.** Ses « ALERTE »
s'écrivaient dans un journal du conteneur Stalwart ; celle du 20 sept.
(« cause inconnue ») n'a jamais été lue. Son en-tête le disait pourtant :
ce qui manquait, c'était que quelqu'un sache.

**Chemin écarté — alerter par le courrier.** Un disque plein fait tomber
Stalwart (sa file d'envoi s'écrit sur le disque) : l'alerte partirait mal
au moment où elle compte. Et les alertes de Stalwart (`describe Alert`)
portent sur ses métriques, pas sur le disque de la machine.

**Relevé — le volume des sauvegardes paraît « récupérable ».**
`docker system df` compte `sis-sauvegardes` comme récupérable : aucun
conteneur en marche ne le monte. Un `docker volume prune` l'effacerait.
Écrit dans `menage-disque.sh` et `AGENTS.md`.

**Relevé — pas de quota sur le compte `lms`.** La sentinelle lit
`maxDiskQuota` absent (« -1 % ») : la veille du quota (0.21) ne peut rien
dire. Hors de ce chantier ; à trancher.

**Relevé — épreuves.** Le canal : trois envois, deux reçus (le doublon tu),
lus par l'API de ntfy. Le seuil de 85 % simulé : alerte, ménage réel,
compte rendu, puis un seul « revenu » au retour sous 75 %.
