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
