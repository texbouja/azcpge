# Journal — 0.50.1

## 6 nov. 2026

`droitsDuPorteur` (`lib/wopi/porteur.ts`) rend désormais
`{ ouvrir, bureautique, ecrire }` : `ouvrir` = compte non fermé ;
`bureautique` = rôle de `ROLES_DE_LA_BUREAUTIQUE` ; `ecrire` = bureautique
∧ partage modifiable ∧ pas *voir comme*. `/api/wopi/status` (ce que *Files*
montre) se règle sur `bureautique` : l'écran de *Files* ne change pas.
`launch` et chaque appel de l'éditeur (`request.ts`) se règlent sur
`ouvrir` ; sans écriture, `launch` ne prend que l'action `view`.

La publication ouvre une pièce par la voie des **pièces jointes** (`blobId`
+ compte `lms`) : toujours en lecture (`launch`, amont #1047), sans faire
sortir le nœud ; `probeBlob` sous les droits du lecteur — Stalwart tranche.

**Contradiction** : la limite de 20 de l'édition communautaire
(`license.js` : `connections` et `connectionsView` =
`LICENSE_CONNECTIONS`). `DocsCoServer.js` ne vérifie la licence que si
`!conn.user.view || isLiveViewer` ; `isLiveViewer` = `view` ∧
`coEditingMode === 'fast'`. Non éprouvé ici : le mode de co-édition d'un
lecteur WOPI n'est pas réglable par WOPI.
