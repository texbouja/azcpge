# Journal — 0.65

## 18 oct. 2026

**Chemin écarté — extraire les figures du PDF** (`pdftocairo -svg`).
Fidèle au trait près, mais la page entière (le recadrage n'agit pas en SVG),
chaque lettre en glyphe dessiné (320 pour une figure), des couleurs figées
que l'écran sombre efface. Sadik a choisi la reconstitution.

**Contradiction — la batterie de gouttes (LSR 9) ne croise pas ses fils.**
L'énoncé dit « des fils électriques reliant chaque récipient à l'électrode
opposée » ; la figure du PDF les mène d'une électrode à l'autre. La figure
reconstituée suit l'énoncé : chaque récipient à l'électrode d'en face.

**Contradiction — les données de LSR 2 s'arrêtent à la première.** Le PDF
n'en porte qu'une, finie par un point-virgule ; le courant, le champ et la
masse ne sont que sur la figure. La retranscription garde l'unique donnée,
sans compléter l'énoncé.

**Contradiction — des chevauchements dans les figures du PDF.** « rayon
incident » sous l'arc de la déviation, « condensation isobare » sur le
point 3, « cylindre métallique » sous la flèche de $\vec B$, $V_2$ barré par
ses pointillés : corrigés dans les SVG, rien n'y est déplacé qui change le
sens.

**Contradiction — une figure SVG ne s'affichait pas.** `fetchBlobAsObjectUrl`
retype à dessein une SVG en `application/octet-stream` (ouverte seule, elle
exécuterait ses scripts dans l'origine du webmail) ; un `<img>` ne la dessine
plus.

**Chemin écarté — la nettoyer et la reservir en `image/svg+xml`.** Le profil
SVG de DOMPurify retire `<use>`, dont quatre figures se servent ; l'autoriser
demandait un crochet de plus. Retenu : `imageBlobUrl` de l'amont, qui sert la
SVG en `data:` — origine opaque, rien n'y porte, et `img-src` l'admet.
