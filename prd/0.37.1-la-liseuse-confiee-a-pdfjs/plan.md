# 0.37.1 — La liseuse confiée à pdf.js

Sadik, 14 oct. 2026 : la liseuse ne suit pas les liens internes d'un PDF.
Puis, en reprenant : « pdf.js et pdfjs-dist contiennent tout ce qu'il faut,
leur déléguer tout ce qu'ils peuvent gérer nativement ; on se concentre sur
l'intégration dans l'environnement. » Et : « un soin particulier au calque
texte, à la sélection et à la recherche. Notre lecteur n'est plus un simple
aperçu, c'est un support de lecture prolongée. Se contenter de ce qui est
disponible, sans le brider. »

## Ce que pdf.js fait (pdfjs-dist 6.2.108, `web/pdf_viewer.mjs`)

- **`PDFViewer`** : les pages dessinées à l'approche de la vue, le zoom (au
  pincement compris), les ajustements (automatique, largeur, page entière),
  deux pages en vis-à-vis (`spreadMode`), la rotation ;
- **le calque de texte** (`textLayerMode: 1`) : sélection, copie ;
- **le calque des liens** (`annotationMode: ENABLE_FORMS`) : destinations
  internes, adresses en nouvel onglet (`LinkTarget.BLANK`,
  `noopener noreferrer nofollow`), et les adresses écrites en clair
  (`enableAutoLinking`) ;
- **`PDFLinkService`** : chaque saut, à la hauteur de sa destination — les
  liens, et le sommaire (`goToDestination`) ;
- **`PDFFindController`** : la recherche, le compte, le surlignage ;
  casse, mots entiers, accents (insensible par défaut).

## Ce que le socle y met

La barre de la plateforme ; le panneau — sommaire du PDF et marque-pages du
lecteur (0.37) ; le plein écran ; le champ de recherche (Ctrl+F, Entrée,
Maj+Entrée, F3, Échap) ; **Retour** (Alt+←) après un saut — `PDFLinkService`
étendu pour noter d'où l'on part. Le rendu maison (canevas, pincement,
double toucher, page courante) est retiré.

## Ce qu'on laisse

L'édition d'annotations (`annotationEditorMode: DISABLE`) ; l'impression
(*Télécharger* reste) ; `PDFHistory`, qui écrit dans l'historique du
navigateur, que le routeur tient ; les miniatures, qui ne sont pas un
composant de `pdf_viewer.mjs`.

## Lot

1. `components/lms/liseuse-pdf.tsx`, `lib/lms/sommaire-pdf.ts` (la
   destination gardée), les intitulés.
