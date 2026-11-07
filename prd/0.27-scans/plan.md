# 0.27 — Scanner des documents

Sadik, 2 oct. 2026 (`draft.md`) : une fonction de scan, commune à la
plateforme. Les pièces qu'on joint aujourd'hui depuis un téléphone sont des
photos brutes — de travers, avec le fond de la table, lourdes. Le scan les
rend lisibles et légères : bords détectés, perspective redressée, filtre
adapté au texte, compression forte, et plusieurs pages en un PDF.

## 1. Ce que Sadik a fixé

- **Où** : là où le LMS fait joindre un fichier — **publications, planches
  de colle, cahier de textes**. Pas le courrier : la pièce jointe est une
  fonction de Bulwark, on n'y touche pas.
- **Un bouton à lui**, *Scanner*, distinct de *Joindre*.
- **Sur téléphone et tablette seulement.**
- **La capture et le traitement sur l'appareil ; l'assemblage du PDF sur le
  serveur, par Typst.**
- **Libre et sans abonnement**, et **sans pénaliser les performances** de la
  plateforme.

*Joindre* garde son comportement : sur Android comme sur iPhone, un champ de
fichier qui accepte des images propose déjà l'appareil photo ou les fichiers
— c'est le navigateur, non la marque (Sadik, 2 oct.).

## 2. Les bibliothèques (relevé du 2 oct.)

| | licence | poids | dernière version | moteur |
| --- | --- | --- | --- | --- |
| **scanic** 1.6.0 | MIT | **296 Ko**, aucune dépendance | août 2026 | Rust → WebAssembly |
| jscanify 1.4.3 | MIT | 30 Mo (`canvas`, `jsdom`) | juil. 2026 | OpenCV |
| react-perspective-cropper 0.2.2 | MIT | + OpenCV | **janv. 2023**, abandonné | OpenCV |
| OpenCV.js seul | Apache-2.0 | 14,7 Mo | juin 2026 | — |

*WeScan* est une bibliothèque iOS (Swift), sans pendant JavaScript ;
*DocScanner.js* et *ImgTouchCanvas* n'ont pas de paquet maintenu.

**Retenu : scanic.** Il apporte la détection des bords, le redressement
(< 10 ms) et un **éditeur de coins tactile** (loupe, ajustements fins) ; il
pèse cent fois moins qu'OpenCV. Son **détecteur ML** facultatif se télécharge
d'un CDN (~2 Mo) : **écarté** — rien ne part hors du socle, et le détecteur
classique suffit à une feuille posée sur une table. À revoir si l'essai sur
de vraies copies le contredit.

**À écrire chez nous** : les filtres (couleur, gris, noir et blanc pour le
texte) et la compression, sur un `canvas` — quelques dizaines de lignes.

## 3. Le parcours

1. *Scanner* — l'appareil photo **natif** (`<input type=file accept=image/*
   capture=environment>`) : sa qualité et sa mise au point valent mieux qu'un
   flux `getUserMedia`, et rien ne reste ouvert entre deux pages.
2. La page : bords détectés, coins à ajuster, redressée.
3. Le filtre (couleur, gris, texte), la page ajoutée au paquet.
4. *Page suivante*, ou *Terminer* ; les pages se réordonnent et se retirent.
5. *Terminer* : les pages, compressées, partent au serveur, qui rend un PDF
   ; le PDF entre dans la liste des pièces **par le même chemin que
   *Joindre*** — l'écran hôte ne sait pas d'où vient le fichier.

**Les performances** : rien du scanner n'est chargé avec la page. scanic et
son WebAssembly s'importent **au toucher du bouton** ; le reste de la
plateforme ne paie rien.

## 4. Le serveur : un PDF par Typst

Une route (`POST /api/scan/pdf`) reçoit les pages (JPEG), les pose une par
page A4 et rend le PDF — sans rien garder. Typst 0.15.1 est **déjà dans
l'image** (0.04, `lib/sis/typst.ts` : tubes, aucun réseau, aucun fichier
temporaire) ; les images lui arrivent par le même chemin que les paquets
du bulletin. Bornes : nombre de pages et poids total, à fixer au lot 1.

### 4.1 Lu dans les versions posées (lot 1)

- **scanic 1.6.0** (`package.json`, version exacte) : ES module, sans effet
  de bord (`sideEffects: false`), types fournis. **Son WebAssembly est inclus
  dans le JavaScript** (base64, ~107 Ko non compressé) : ni fichier `.wasm` à
  servir, ni CDN — Next le découpe comme tout module importé à la demande.
  Seul le détecteur ML, écarté, pointe vers jsDelivr, dans un module à part
  qu'on n'importe pas.
- **API** : `scanDocument(image, options)` → `{ success, corners, output }` ;
  `extractDocument(image, coins, { output: 'canvas' })` ;
  `createCornerEditor({ container, image, corners, magnifier, toolbar:
  { labels }, theme, onConfirm })` — libellés traduisibles, couleurs par
  variables CSS (`--scanic-accent`…), loupe.
- **Typst** : `composer(source, 'pdf', fichiers)` (`lib/sis/typst.ts`) pose
  déjà des images dans un dossier propre à l'appel, effacé quoi qu'il
  arrive — le chemin des énoncés (0.25). Rien à inventer.
- **Les trois écrans** reçoivent un `File` : la planche, un par exercice
  (`modifier(courant, { fichier })`) ; le cahier, une liste (`deposer`) ; la
  publication, une liste (`setFichiers`). Le scanner rend son PDF en `File`
  au même endroit.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 0 — le plan | ce document |
| 1 — la documentation | scanic 1.6.0 lu dans sa version posée (API, éditeur, WebAssembly sous Next) ; Typst 0.15.1 et les images ; le chemin de *Joindre* dans les trois écrans |
| 2 — le scanner | capture, détection, éditeur de coins, redressement — chargé au toucher |
| 3 — filtres et compression | couleur, gris, texte ; JPEG compressé ; plusieurs pages |
| 4 — le PDF | la route Typst, ses bornes |
| 5 — dans le LMS | le bouton *Scanner* des publications, des planches et du cahier, sur téléphone et tablette seulement |
| 6 — recette | Android et iPhone, sur de vraies copies (manuscrit, énoncé imprimé, photo de biais) ; poids d'une page |

## 6. Tranché (Sadik, 2 oct.)

1. **Le filtre par défaut** : *texte*.
2. **Cinq pages** au plus par scan — **un réglage du centre**, dans
   *Paramètres › SIS › Centre* (de 1 à 20, migration 0093).
3. **Le PDF se nomme** `scan-AAAA-MM-JJ.pdf` — le jour du centre, non celui
   de l'appareil.

## 7. Recette de l'agent (2 oct., en ligne)

Téléphone émulé (iPhone 13) et poste, compte de Sadik, formulaire de
publication ouvert puis quitté sans publier. Photo d'essai : une feuille de
texte de biais sur une table, une ombre sur la gauche.

| contrôle | résultat |
| --- | --- |
| *Scanner* à côté de *Joindre* sur téléphone ; absent sur poste | ✓ |
| bords détectés, éditeur de coins ouvert | ✓, en ~230 ms |
| page redressée, filtre *texte* par défaut, ombre effacée | ✓ |
| PDF `scan-2026-10-02.pdf` joint à la publication | ✓ |
| poids d'une page de texte | **33 Ko** (120 Ko avant le passage au PNG) |
| six pages envoyées pour une borne de cinq | refusées (`trop_de_pages`) |
| rien ne déborde sur téléphone | ✓ |

Corrigé en chemin : un cadre noir autour de la page (les coins débordaient
d'un rien sur la table) — rognage de 1,5 % ; et la page de texte, partie en
JPEG, pesait trois à six fois trop — elle part en PNG.

Reste : la recette de Sadik sur de vrais téléphones (Android et iPhone),
l'appareil photo natif et de vraies copies.

## 8. Recadrer (Sadik, 3 oct.)

La recette de Sadik passe de bout en bout ; mais une capture posée sur une
A4 flotte dans du blanc. **Recadrer**, une case du scanner, garde la largeur
d'une A4 et laisse la hauteur de chaque page suivre sa capture (`height:
auto` chez Typst) ; le choix reste sur l'appareil. Éprouvé : une capture de
1700 × 600 donne une page de 210 × 74 mm, contre 210 × 297 sans la case.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« l'épreuve en ligne ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
