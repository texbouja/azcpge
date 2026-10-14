# Journal — 0.37.1

## 14 oct. 2026

**Chemin écarté** : un calque de liens maison (`lib/lms/liens-pdf.ts`,
coordonnées converties, destinations résolues à la main) — interrompu par
Sadik : pdf.js le fait.

**Relevé** (doc de la version posée, `types/web/*.d.ts` et
`web/pdf_viewer.mjs`) : `pdf_viewer.mjs` lit pdf.js sur
`globalThis.pdfjsLib`, que `build/pdf.mjs` pose — d'où l'ordre des
imports ; le conteneur du `PDFViewer` doit être positionné en absolu ;
sans `<link type="application/l10n">`, `GenericL10n` prend son texte
anglais intégré, sans requête ; l'évènement du compte se nomme
`updatefindmatchescount`. `pdf_viewer.css` est global : deux classes
génériques (`.dialog`, `.toggle-button`), qu'aucun composant du socle
n'emploie.

**Relevé** (banc local, PDF LaTeX composé par l'image TeX Live, sans
réseau) : 6 pages ; calque de texte ; 4 liens ; la table des matières
mène de la page 1 à la page 4, *Retour* ramène à la page 1 ; le lien
externe en nouvel onglet, `noopener noreferrer nofollow` ; l'adresse
écrite en clair devient un lien ; « serie entiere » trouve « série
entière » (1 / 1), 0 avec les accents respectés ; une sélection copie le
texte ; au téléphone (390 px), aucun défilement horizontal, recherche
1 / 2. Non éprouvé en ligne sur une vraie publication.

**Contradiction** (Sadik, 14 oct., au téléphone) : la page n'occupe plus
toute la largeur. `PDFViewer` réserve 40 px à la barre de défilement dans
son ajustement à la largeur, et cadre chaque page de 9 px — 333 px de page
sur 390. L'option `removePageBorders` ôte l'un et l'autre (source de la
version posée, `#getScale` et `pdf_viewer.css`). Elle s'applique sur un
écran tactile, un cadre de moins de 640 px et en plein écran — où la page
bord à bord demandée en 0.37 s'était perdue au passage ; le bureau garde
le cadre. Banc : 390/390 au téléphone, 844/844 en paysage, 984/1024 au
bureau.
