# 0.22.13 — L'énoncé reçu

*Ouvert le 4 nov. 2026, à la demande de Sadik.*

## 1. Le défaut

Une planche de colle qui inclut une page d'un PDF déposé
(`![[sujet.pdf#3]]`) composait bien le rapport envoyé par courrier avec
cette page seule. Mais à la publication, le socle partageait à l'élève, en
lecture, **le fichier déposé entier** (`partagerLesEnonces`), et sa fiche
(*Mes rapports de colle*) l'ouvrait et le téléchargeait entier. Un PDF de
plusieurs exercices, réparti page par page, montrait à chacun ceux des
autres.

## 2. La règle

**L'élève ne voit que l'énoncé qu'il a reçu, quel que soit l'écran qui
affiche la colle** (Sadik, 4 nov.). Une planche tirée de la banque est déjà
copiée dans la planche de l'élève ; un PDF déposé suit le même principe par
un autre mécanisme :

- l'élève n'a **aucun droit** sur le dépôt de la séance ;
- le socle lit le fichier pour lui (compte des tâches), pour un rapport à
  lui dont l'énoncé se montre, et rend **les pages que sa planche cite** —
  le fichier entier si une inclusion le cite sans page ;
- l'extrait est composé par Typst, chaque page à sa taille.

La direction lit toujours le dépôt entier : elle lit le dossier `Colles`
(0.20.8).

## 3. Lots

1. **Le code** — `pagesCitees`, `extraireLesPages`, la route
   `/api/lms/colles/mes-rapports/enonce`, la carte qui lit par le socle, la
   publication qui ne partage plus. Bascule.
2. **Les partages posés** — `scripts/colles-retirer-les-enonces-partages.ts`,
   après la bascule : tout destinataire d'un fichier déposé qui n'est pas
   celui de son dossier en est retiré. État d'avant gardé.
3. **Le recadrage** (Sadik, 4 nov.) — une page citée seule se réduit au
   cadre de son encre, marge de 12 pt : Typst la rend en PNG à 72 ppp,
   `sharp` mesure, Typst recompose la page d'origine décalée sous ce cadre —
   l'extrait reste vectoriel. Même règle à l'écran (pdf.js, le canvas
   mesuré), dans l'extrait de l'élève et dans le PDF du rapport. Un pied de
   page compte comme de l'encre : c'est aux PDF de s'y adapter (Sadik).
4. **Les extraits gardés, et la direction** (Sadik, 4 nov.) — une page
   recadrée se garde en base (`colles_extraits`, migration 0170), liée au
   blob d'où elle sort : l'élève, la direction et le PDF du rapport la
   relisent sans Typst. La carte du rapport, chez la direction, montre ce
   que l'élève a reçu (`/api/sis/rapports-de-colle/enonce`) ; le dépôt
   entier se lit dans *Files*. Les deux dernières semaines se recadrent
   d'avance (`scripts/az/colles-extraits-retroactifs.ts`).
5. **Le fichier cité entier** (Sadik, 4 nov. : la direction voyait encore
   les fichiers entiers) — 52 des PDF cités sans page, sur les deux
   dernières semaines, n'ont qu'une page : la page entière arrivait telle
   quelle. Toute page d'énoncé se recadre, citée seule ou avec son fichier,
   jusqu'à 12 pages ; au-delà, c'est un document, rendu tel quel.
