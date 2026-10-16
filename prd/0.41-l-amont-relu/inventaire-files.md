# Inventaire — ce que le socle a mis dans Files (lot 6, 16 oct. 2026)

La liste à rétablir sur le Files de l'amont (1.14.2). Une ligne, un ajout du
socle ; pour chacun, ses commits, les fichiers qu'il touchait, et ce qui
l'éprouve. **Chaque ajout se rétablit en un commit**, puis se coche.

**Rétabli en entier** (1b26f3c2, 036b5b40, 6fe3713e) ; recette de Sadik le
16 oct. 2026. La fenêtre *Depuis Fichiers* (7) reste à part : sa
réconciliation avec le `file-picker-dialog` de l'amont est celle du lot 8.

La base de départ n'est pas 1.9.2 pur : une ancienne fusion de l'amont y a
apporté une part de 1.10 (WOPI #425, recherche globale #847, RTL de la vue
`.eml`). Depuis, les reprises de 0.41 (lots 1 à 5) ont touché
`eml-preview.tsx`, `file-preview-modal.tsx` et `lib/jmap/client.ts` — elles
viennent de l'amont, et 1.14.2 les porte déjà.

| # | Ajout du socle | Commits | Fichiers (avant) | Épreuve, recette |
| --- | --- | --- | --- | --- |
| ✓ 1 | **Partagés avec moi** : dossier virtuel `_partages`, le Drive du centre `lms`, l'arbre qui ouvre un partage à sa place et suit le dossier ouvert, une racine vide qui le montre encore (0.21) | b85a32e9, db3a4bcc, 7b19c19c, 29e4bf99 | `file-browser`, `folder-tree-sidebar`, `files-app`, `file-store` | un élève voit `lms` › une publication ; un professeur, *Programmes* en lecture ; un partage sans ses parents (0.32.10) se range où il faut |
| ✓ 2 | **La barre des modules du socle** : Fichiers prend la barre (et le compte) au téléphone | 66a4be06, 6a718b6b | `files-app`, `mobile-header` | au téléphone, la barre du socle, le menu du compte |
| ✓ 3 | **La jauge du quota du socle** dès l'ouverture, le refus expliqué au téléphone | 50c7ae22, 92110403 | `files-app`, `navigation-rail` | la jauge à l'ouverture ; un envoi au-delà du quota : le message |
| ✓ 4 | **Un aperçu stable** : il ne se recharge pas à chaque rafraîchissement | 5546c862 | `file-preview-modal`, `files-app` | un PDF ouvert ne clignote pas toutes les 30 s |
| ✓ 5 | **Le Markdown** : l'aperçu d'un `.md` rend ses formules et ses images (`apercu-markdown.tsx`) ; *Ouvrir dans l'éditeur* ; tout `.md` s'ouvre dans l'éditeur, jamais dans OnlyOffice ; un `.txt` reste à l'aperçu | cd71e05f, 797715ac, c4a12676, 3d032388, 6c97a0b5 | `apercu-markdown`, `file-preview-modal`, `file-browser`, `files-app` | un `.md` à formules et `![[image]]` : l'aperçu ; double clic : l'éditeur ; un `.txt` : l'aperçu |
| ✓ 6 | **Nouveau document, classeur, présentation** (OnlyOffice, 0.50) | d840c500 | `file-browser`, `files-app`, `use-wopi-status`, `file-store` | *Nouveau* › *Document* : il naît et s'ouvre dans OnlyOffice — **à réconcilier** avec le *Nouveau* de l'amont (1.14) |
| ✓ 7 | **La fenêtre Depuis Fichiers** (imports du SIS, publications 0.13.4) | faccad35 | `depuis-fichiers.tsx` (à part) | un import du SIS par *Depuis Fichiers* ; une pièce de publication — **à réconcilier** avec le `file-picker-dialog` de l'amont |
| ✓ 8 | **OnlyOffice, côté serveur** (0.50) : `identifiant`, `porteur`, `verrous`, `db/schema/wopi.ts` ; la session au laissez-passer (0.41, lot 4) | — | `lib/wopi/*`, `app/api/wopi/*` | ouvrir, écrire à deux, lecture seule ; se déconnecter ferme l'éditeur |
| ✓ 9 | **Les intitulés français** : *Partagés avec moi*, les menus | — | `locales/fr` | aucun libellé anglais à l'écran (« Share/Shared » restait non traduit avant 0.41) |
| ✓ 10 | **Lucide** : les icônes du socle restent Lucide | — | tous | aucune icône Tabler importée |

Hors de Files mais à revoir au passage : la recherche globale (#847, déjà
dans l'arbre) lit `listAllFileNodesAcrossAccounts` ; le correctif #1069
(lot 5) y est.
