# 2026-12-22 — Les envois de plus de 10 Mo arrivent tronqués

**Sadik dépose deux copies scannées du DS 6 dans *Files* (dossier
`Corrections/DS 6/`) : le dépôt se dit réussi, mais les fichiers ne
s'ouvrent pas.**

| | |
| --- | --- |
| Service touché | tout envoi de plus de 10 Mo par le relais JMAP du socle (`/jmap/upload/…`) : un fichier de *Files*, une pièce jointe de courrier |
| Durée | depuis une date non établie (le journal du conteneur ne remonte qu'à la dernière bascule) ; signalé le 22 déc. ; corrigé le 22 déc. |
| Cause | Next.js garde en mémoire le corps de toute requête qui traverse `proxy.ts`, et n'en transmet que les 10 premiers Mo (`experimental.proxyClientMaxBodySize`, 10 Mo par défaut), sans erreur |
| Données perdues | les fichiers tronqués : la fin de chacun n'a jamais atteint Stalwart. Ils sont à redéposer |

---

## 1. Ce qui se voyait

Deux PDF de 10 442 979 et 10 431 275 octets dans le dossier, déposés sans
message d'erreur. Ils commencent par `%PDF-1.5` mais n'ont ni table de
références ni `%%EOF` : aucun lecteur ne les ouvre.

## 2. Le diagnostic

1. **Stalwart** annonce `maxSizeUpload` à 50 000 000 octets. Écarté.
2. **nginx** (`az.mpstar.ma`) : `client_max_body_size 50m`. Écarté ; il
   aurait d'ailleurs refusé (413), non tronqué.
3. **Le journal du conteneur `azcpge`**, à chaque dépôt :
   `Request body exceeded 10MB for /jmap/upload/p. Only the first 10MB will
   be available unless configured.` `proxy.ts` laisse passer `/jmap` vers le
   relais, mais Next a déjà lu le corps pour lui, et coupe à la borne.

## 3. La correction

`experimental.proxyClientMaxBodySize: "50mb"` dans `next.config.ts` — le
nom que la version posée (Next.js 16.3.8) tient, `middlewareClientMaxBodySize`
y étant déprécié. La borne est celle de nginx et de Stalwart : au-delà,
nginx refuse avant que Next ne lise rien.

## 4. Ce qui reste

- Les deux scans sont à redéposer.
- Le journal du conteneur ne remonte qu'à la dernière bascule : un fichier
  tronqué plus tôt n'y a laissé aucune trace. Un fichier de *Files* ou une
  pièce jointe d'un peu moins de 10 485 760 octets en est le signe.
