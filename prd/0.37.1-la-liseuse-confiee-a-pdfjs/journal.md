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
