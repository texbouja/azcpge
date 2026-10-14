# 0.32.10 — L'arbre des documents

Sadik, 14 oct. 2026 : le fil d'Ariane de l'éditeur **est** son arbre de
fichiers — le seul chemin vers un document. Il se prend au sérieux, comme
tout ce qui touche au système de fichiers et à ses représentations.

## 1. Le constat

Relu le 14 oct., après le correctif du même jour (le document cliqué
s'ouvrait mal, le premier de la liste s'ouvrait seul) :

1. **Un document partagé disparaît** quand son dossier parent n'est pas
   lisible — un sous-dossier partagé sans ses parents. `cheminDe` rend
   `null` et le document est passé ; *Files*, lui, le montre comme une
   racine du partage (`racinesPartagees`). L'éditeur et *Files* ne
   montrent pas le même arbre.
2. **Le survol ne se voit pas** : `muted` (#f1f5f9) sur le fond blanc de la
   liste.
3. **L'ordre** n'est pas celui du serveur : `Chapitre 10` avant
   `Chapitre 2` (tri sans ordre numérique).
4. **Une étape introuvable se replie en silence** sur le dossier parent
   (`trouver`) : la liste montre un autre dossier que celui demandé.
5. **Le clavier** n'atteint pas l'arbre : ni flèches, ni rôle `tree`, ni
   `aria-expanded` ; à l'ouverture, le document courant n'est ni montré
   ni désigné, dans une longue liste.
6. **Un nom coupé** ne se lit nulle part.
7. **Au téléphone**, la fermeture au clic dehors écoute `mousedown`.

## 2. Ce qu'on fait

1. **Le serveur** (lot 1) : dans un compte partagé, une lignée qui
   s'interrompt fait du dernier dossier lisible une racine du partage —
   `Partagés/<compte>/<dossier>`, comme *Files*. Dans son propre compte,
   une lignée perdue reste écartée.
2. **L'arbre, pur et éprouvé** (lot 2) : `lib/lms/arbre-des-documents.ts` —
   l'arbre, trié comme le serveur (français, numérique, sans casse) ; le
   dossier d'un chemin, ou rien ; les dossiers à déplier vers un
   document ; les lignes visibles, dans l'ordre, pour le clavier.
3. **Le composant** (lot 3) : survol marqué (`accent`), distinct du
   document courant ; rôle `tree`, `treeitem`, `group`, `aria-expanded`,
   `aria-selected`, `aria-level` ; flèches ↑ ↓ (ligne), → (déplier,
   entrer), ← (replier, remonter), Début, Fin, Entrée ; à l'ouverture, le
   document courant désigné et amené à l'écran ; Échap rend la main à
   l'étape ; le nom entier en `title` ; `pointerdown` ; une liste dont le
   dossier disparaît se ferme.

Vérifié au téléphone avant livraison.

## 3. Les lots

| lot | | |
| --- | --- | --- |
| 1 | les partages sans leurs parents | `cheminDe`, son épreuve |
| 2 | l'arbre, pur | `arbre-des-documents.ts`, ses épreuves |
| 3 | le composant | survol, clavier, accessibilité, téléphone |
