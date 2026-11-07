# 0.32.14 — Le SVG dans les éditeurs

Un utilisateur l'a relevé (Sadik, 29 oct. 2026) : l'éditeur Markdown, et
ce qui s'y rattache, ne prend pas les pièces en SVG. Le Mur les prend
depuis 0.64 (les figures), les éditeurs non.

## 1. Où le SVG est refusé

| porte | navigateur | serveur |
| --- | --- | --- |
| l'éditeur de documents (0.32) | `accept` de « Déposer » (`lms-editeur.tsx`) | `TYPES` de `/api/lms/contenu/<id>/fichiers` |
| le dépôt de la séance, dans une planche (0.22.9) | `accept` (`lms-planche.tsx`) | `TYPES_PRIS` (`lib/lms/depot.ts`) |
| la banque de planches (0.30) | `accept` (`lms-banque.tsx`) | `TYPES_D_IMAGE` (`lib/lms/banque.ts`) |
| le PDF, commun aux trois | — | `IMAGES` et `EXTENSIONS` (`lib/lms/enonces.ts`) : le SVG inclus devient « illisible » |

Typst lit le SVG nativement : il se compose tel quel, au trait.

## 2. Ce qui protège déjà

Un SVG peut porter du script. Il ne doit jamais s'exécuter dans le socle :

- **à l'écran**, l'image passe par `imageBlobUrl` (`lib/file-preview.ts`) :
  un SVG y devient une adresse `data:`, d'origine opaque, où rien ne
  s'exécute — l'éditeur et `planche-html` l'emploient ;
- **ouvert seul**, le fichier d'un document est servi sous
  `Content-Security-Policy: default-src 'none'; sandbox` et `nosniff`
  (`/api/lms/contenu/<id>/fichiers/<nom>`, comme les documents d'une
  publication) ;
- **le téléchargement JMAP** des dépôts et de la banque exige un en-tête
  `Authorization` : une adresse ouverte dans un onglet ne rend rien.

Rien à ajouter de ce côté : le SVG entre par les mêmes chemins que les
autres images.

## 3. Ce qui change

Le SVG s'ajoute aux quatre listes du § 1, et aux trois `accept`. Une
figure dessinée au trait sombre s'inverse à l'écran sombre, comme au Mur
(`md-figure`, 0.64) — le rendu Markdown commun le fait déjà au nom du
fichier.

Hors de ce chantier : les **pièces du cahier de textes** et des
**publications** (`FORMATS_DE_PIECE`), qui ne passent pas par l'éditeur
Markdown.

## 4. Lot

Un lot : les listes, un test du PDF avec une SVG incluse, la bascule,
l'essai à l'écran (téléphone et bureau, clair et sombre).

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la bascule, l'essai à l'écran ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
