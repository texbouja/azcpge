# Journal — 0.50.2

## 6 nov. 2026

**Chemin écarté** : la lecture en direct dans OnlyOffice pour tous (0.50.1,
livrée puis résiliée le même jour) — limite de 20 lecteurs « en direct » de
l'édition communautaire (`DocsCoServer.js` : licence vérifiée si
`!view || isLiveViewer`), OnlyOffice à chaque lecture, lourd sur téléphone.

**Chemin écarté** : pandoc (3.7.0.2, installé sur l'hôte, absent du
conteneur du socle) — ne lit ni `pptx` ni `xlsx` ; sur un `docx`, une remise
en forme, pas une reproduction.

API de conversion (doc de la version : `POST /converter`, JSON par
`Accept: application/json`, JWT dans le corps, `token`, signé de
`JWT_SECRET` sur les champs de la demande ; `async: true` interrogé avec la
même `key` jusqu'à `endConvert`). Ouverte derrière `office.mpstar.ma`
(nginx transmet tout à 127.0.0.1:3110), fermée par la clé.

**Contradiction** : la clé n'était que dans l'environnement d'OnlyOffice.
`onlyoffice.env` (une seule entrée, `JWT_SECRET`, nom libre côté socle)
s'ajoute à l'`env_file` du socle : une version, aucune copie.

OnlyOffice télécharge l'original par `/api/lms/conversion/source/<jeton>`
(HMAC du secret de session, préfixe `lms-conversion:`, 10 min ; blob lu par
le compte des tâches). Le PDF : `uploadFileBlob` + `creer` au nom de
l'auteur (`jetonAuNomDe`), partage de l'original recopié, pièce rattachée
(`rattachee_a`) ; un original changé : `updateFileNodeBlob` sur le même
nœud. Table `lms_conversions` (migration 0171). Balayage toutes les deux
minutes, deux conversions par tour, trois essais.

**Contradiction** : `sudo -u deploy -- test -r` échoue alors que
`sudo -u deploy -- sh -c 'test -r …'` réussit : `deploy` lit bien
`onlyoffice.env` (ACL `user:deploy:r`).

**Contradiction** (premier balayage, 13 h 22) : la conversion réussit, le
dépôt échoue — « You do not have access to blobId ». Un blob téléversé
avec le jeton de l'auteur va dans *son* compte ; le compte `lms` ne peut
pas le référencer dans `FileNode/set`. Le PDF se téléverse et se crée par
le compte des tâches, membre de `lms`.
