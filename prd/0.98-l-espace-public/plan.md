# 0.98 — L'espace public

> mpstar.ma doit pouvoir héberger du contenu public sans authentification
> ni passage obligé par le socle. Une infrastructure minimale doit être
> mise en place pour reprendre certaines fonctionnalités du socle :
> CodeMirror et le pipeline de rendu Markdown-it avec KaTeX ; le lecteur
> PDF du socle ; la possibilité de changer de mode sombre/clair sur la page
> d'accueil ; l'organisation des publications dans le LMS (plusieurs PDF
> et un Markdown *Sur site*). — Sadik, 13 déc. 2026

Première publication : le programme du stage intensif de mathématiques
(classes MPSI, décembre 2026) du Centre d'excellence académique de
Bouznika, projet du ministère de l'Éducation nationale et de la Fondation
Cheikh Zaïd, encore en construction : le stage s'est tenu dans les locaux
que le Centre Al Zahrawi lui a prêtés. Il s'adresse à des élèves de tous
les centres de prépa publics, pas à ceux du centre.

## 1. Ce qui existe

- `mpstar.ma` est servi par nginx seul, depuis `/var/www/attente` :
  l'accueil, deux pages légales, et `livre` (une page d'ouvrage et sa
  liseuse pdf.js, écrites à la main ; un compteur de visites écrit par
  un minuteur d'`ubuntu` dans `livre/compteur/`). `try_files $uri
  $uri.html /index.html` sert une page sans extension.
- L'accueil suit le thème du système (`prefers-color-scheme`), sans bascule.
- Le socle a déjà ce qu'il faut reprendre :
  - `lib/lms/rendu-markdown.ts` : markdown-it, KaTeX, encadrés, nettoyage
    par DOMPurify ;
  - `components/lms/editeur/editeur.css` : la feuille `.md-rendu`, qui ne
    lit que des variables `--color-*` ;
  - `lib/lms/sommaire-pdf.ts` : le sommaire d'un PDF, pur ;
  - `components/lms/liseuse-pdf.tsx` : la liseuse, en React, liée au socle
    (marque-pages en base, next-intl, `apiFetch`) ;
  - `pdfjs-dist`, `codemirror`, `esbuild`, `jsdom` : déjà au `package.json`.
- Une publication du LMS : un titre, une description, des documents. Un
  document Markdown s'ouvre par son bouton *Sur site*, qui le rend ; un
  PDF, par la liseuse. Les publications de Sadik joignent chaque PDF en
  trois formats (téléphone, tablette, impression).

## 2. Arbitrages

- **Le site est statique.** Une commande le construit, nginx le sert : ni
  conteneur, ni base, ni Stalwart. Aucun conteneur arrêté ne l'éteint.
- **La logique est dans le dépôt, le contenu non** (Sadik). Le code, sous
  `espace-public/`, sert à tout centre : aucun nom, domaine ni texte d'az.
  Le contenu vit dans un dépôt git local, `/home/ubuntu/espace-public`,
  jamais poussé (Sadik).
- **Le Markdown se rend à la construction**, par la fonction même du socle
  (`rendreMarkdown`), sous jsdom pour DOMPurify : la page arrive rendue,
  se lit sans script et s'indexe. Le contenu est celui de l'auteur ; le
  nettoyage reste, comme dans le socle.
- **Le script ne fait que ce qui demande un navigateur** : la bascule du
  thème, la liseuse, CodeMirror sur les blocs de code (lecture seule,
  coloration). Un paquet esbuild, en `.js` : le `mime.types` de nginx ne
  connaît pas `.mjs`.
- **La liseuse publique est une liseuse à elle**, sans React, sur le
  modèle de `livre/lire.js` : `PDFViewer`, recherche, liens, sommaire
  (`sommaireDuPdf` du socle), zoom, plein écran. Elle garde, dans le
  navigateur, la page où l'on s'est arrêté : il n'y a personne à qui
  rattacher des marque-pages.
- **Trois formats, un document.** `nom_phone.pdf`, `nom_tablet.pdf`,
  `nom_print.pdf` sont un document. La liseuse ouvre le format de l'écran
  (téléphone en dessous de 48 rem, tablette sinon) ; les trois se
  téléchargent.
- **L'organisation se déclare.** Une publication est un dossier qui porte
  un `publication.md` : son en-tête YAML est la fiche (titre, surtitre,
  description, rang, documents rangés par sections), sans corps. Un
  document est un `.md`, qui se lit *Sur site* (et ses PDF du même nom
  s'il en a), ou des PDF seuls.
- **Le thème** : clair, sombre, ou celui du système, retenu dans le
  navigateur (`localStorage`), posé avant le premier rendu pour ne pas
  clignoter. Les PDF restent clairs.
- **nginx ne change pas.** La racine reste `/var/www/attente` ; le site s'y
  écrit, sans jamais toucher `livre/`. La seule pose système : rendre la
  racine à `ubuntu`, comme `livre/compteur` le 18 nov.

## 3. Le contenu

```
/home/ubuntu/espace-public/        (git local)
  site.yaml                        nom du site, adresse de l'accueil
  accueil/                         recopié tel quel à la racine
    index.html  site.css  conditions.html  confidentialite.html
  publications/
    <publication>/
      publication.md               la fiche (YAML)
      *.md                         les textes, qui se lisent Sur site
      *.pdf                        les PDF, trois formats chacun
```

Construit dans `/var/www/attente` :

```
index.html …                       l'accueil, la bascule du thème en plus
publications.html                  la liste des publications
publications/<publication>.html    une publication
publications/<publication>/<texte>.html   un texte, Sur site
publications/<publication>/*.pdf
publications/lire.html             la liseuse (?d=<document>)
commun/                            script, feuilles, KaTeX, pdf.js
```

## 4. Lots

1. **Le constructeur** (`espace-public/`) : lire le contenu, grouper les
   formats, rendre les pages, copier les fichiers. Tests sur la lecture de
   la fiche et le groupement des formats.
2. **Le script du site** : la bascule du thème, CodeMirror sur les blocs
   de code, la liseuse.
3. **L'accueil** : recopié de `/var/www/attente` dans le contenu, il
   prend la bascule du thème, et un lien vers les publications.
4. **Le stage intensif de décembre 2026** : la fiche ; une présentation,
   qui se lit *Sur site* (brouillon, relu par Sadik avant la mise en
   ligne) ; le livret et les
   treize sujets des cinq groupes de la période 1, en trois formats.
5. **La mise en ligne** : la pose système par Sadik, la construction dans
   la racine, la vérification au téléphone et au bureau.

6. **L'accueil d'une publication** (Sadik, 13 déc.) : une publication peut
   avoir sa page d'accueil — un texte (`accueil: presentation.md`), des
   documents à télécharger seulement, sans la liseuse (`telechargements`),
   et un lien vers la page de ses documents (`page_des_documents`), à
   `/publications/<id>/documents`. Sans accueil, la publication est la
   page de ses documents, comme avant.
7. **Les sujets Sur site** (Sadik, 13 déc.) : chaque sujet a son texte
   Markdown, tiré de sa source LaTeX par le convertisseur du socle
   (`scripts/cpgekit-vers-markdown.ts`, 0.64). Ce que la classe `cpgecon`
   ajoute à `cpgedev` s'y apprend : l'environnement `sujet`, le lemme
   (`xlemm`, un encadré `lemma` intégré, *Lemme*), `\cpgesetdeco` et
   `\bigcenterskip` (de la mise en page), les figures TikZ. Une figure
   devient un SVG du dossier (`![[<sujet>-figure-<n>.svg]]`) : le
   convertisseur écrit sa source autonome, la TeX Live d'Overleaf la
   compile (`scripts/az/`, l'image est celle d'az).

## 5. Ce qu'on ne fait pas

- Pas d'édition en ligne : le contenu s'écrit dans son dépôt.
- Pas de cellule de code exécutable (JupyterLite) : du code coloré, à lire.
- Pas de reprise de la page `livre`, qui reste telle quelle.
- Pas de compteur de visites pour les publications : pas demandé.

## 6. Vérification

- `npm run typecheck && npm run lint`, et les tests du lot 1.
- Le site construit dans un dossier de travail, servi en local, vu en
  Playwright au téléphone (390 px) et au bureau, en clair et en sombre :
  l'accueil, la liste, la publication, la liseuse dans les trois formats.
- En ligne : les mêmes pages par `https://mpstar.ma`, sans session ;
  `livre` et son compteur intacts.
