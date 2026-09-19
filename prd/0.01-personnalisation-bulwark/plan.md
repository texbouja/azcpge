# 0.01 — personnalisation-bulwark : plan d'exécution

## Position

Le socle (`0.00`) est posé et sain. Ce chantier porte **la touche du centre**
sur le fork Bulwark : ce que Sadik demande d'y voir, par lots courts qui se
montrent et se basculent. Le nom parle de la nature du chantier, pas d'un
colis : la personnalisation du socle se fait ici, d'abord le **math en
courrier** (lot 1), puis les **polices par défaut** du projet (lot 2).

## Objectif

1. **Math dans le courrier (grec)** : l'éditeur écrit du LaTeX avec aperçu
   KaTeX en direct ; le courrier reçu — rédigé chez nous ou par un tiers —
   l'affiche correctement dans le viewer. Rien ne change au modèle de
   sécurité du webmail.
2. **Polices par défaut** : Fira Sans et Fira Code embarquent en woff2,
   servies en local (same-origin) à la racine, et deviennent les polices du
   projet — le sans par défaut est Fira Sans, le code Fira Code.

## Décisions actées

### Le mail porte du LaTeX, pas du KaTeX rendu (lot 1)

Sérialiser du HTML KaTeX figé a tout contre lui : les polices et le CSS de
KaTeX ne voyagent pas chez les destinataires, et un HTML rendu est mort (ni
reprise en éditeur, ni agrandissement, ni correction). **Le message contient
du LaTeX marqué, le rendu se fait à l'affichage.**

Le marqueur est celui de `@tiptap/extension-mathematics` :

- inline : `<span data-type="inline-math" data-latex="…">`
- bloc : `<div data-type="block-math" data-latex="…">`

Petit, lisible, intact dans les brouillons, rendu par le viewer comme par
tout client qui connaît KaTeX. Le LaTeX d'un tiers reçu tel quel (`$…$`,
`\(…\)`, `$$…$$`, `\[…\]`) reçoit le même traitement, avec garde sur les
chiffres (`$100$` n'est pas du math).

### Le rendu KaTeX se fait côté hôte, à l'affichage

L'iframe du viewer est **sans scripts** (sandbox sans `allow-scripts`, CSP
`default-src 'none'`) : KaTeX ne peut pas s'y exécuter. Le rendu se produit
**avant** l'insertion dans la srcDoc, depuis la page hôte, en HTML statique
(`throwOnError:false`, sans macros — sortie sûre par construction). Le CSS
KaTeX n'est injecté en `<style>` que si le message porte du math ; jamais de
`<link>` (la CSP `style-src 'unsafe-inline'` n'admet pas les feuilles
externes).

### DOMPurify : deux attributs inertes de plus (lot 1)

`EMAIL_SANITIZE_CONFIG` a `ALLOW_DATA_ATTR:false` et une `ADD_ATTR` fermée :
sans changement, `data-type`/`data-latex` seraient détruits avant le
transform. On ajoute ce couple à `ADD_ATTR` — attractions inertes, pas des
URIs. Le transform KaTeX court **après** la DOMPurify existante.

### Les polices voyagent dans le socle, pas chez Google (lot 2)

Pas de `next/font/google` pour Fira : les woff2 sont **embarqués** dans le
dépôt et servis à la racine (same-origin `/fonts/…`), comme c'est le cas
pour les polices KaTeX. Aucune dépendance au réseau pour afficher le
produit ; les polices sont disponibles immédiatement, sans latence ni
coupure.

La famille s'appelle exactement **« Fira Code »** et **« Fira Sans »** —
l'ancien chantier cpge a mordu sur « Fira Code Variable » (le nom Fontsource
du paquet à axe variable, pas le nom de la famille) et la feuille ne
servait personne. Ici le nom déclaré est celui que les piles demandent.

## Portée

Fait | Pas fait (Reste)
--- | ---
Lot 1 (fait, rattaché ici) : édition KaTeX dans le compositeur, rendu des reçus (marqueurs + LaTeX tiers, HTML et texte), impression, DOMPurify élargie | Lot 3 et suivants : signatures (sanitizer plus strict), nœuds math en SIS/LMS, import markdown
Lot 2 : Fira Sans + Fira Code embarquées woff2 à la racine, polices par défaut du projet (UI et courrier) | Changement de la police de lecture des emails reçus (le lecteur affiche la famille de l'expéditeur, pas la nôtre)
- | Retrait des autres locales/empiles système (on ajoute, on ne déshabille pas)

## Lots

### Lot 1 — Math en courrier (grec) — **fait, rattaché**

- Dépendances : `katex@^0.16` (+ `@types/katex` dev), `@tiptap/extension-mathematics@^3.22.4`.
- Compositeur : extensions Mathematics + bouton de barre + popover LaTeX
  (aperçu live, `insert/updateInlineMath`, `insert/updateBlockMath`),
  édition au clic sur un nœud existant.
- Affichage : `lib/email-math.ts` (transform marqueurs + délimiteurs,
  injection CSS conditionnelle), branché sur la srcDoc du viewer et sur
  l'impression ; `EMAIL_SANITIZE_CONFIG` + `data-type`, `data-latex`.
- Clés de traduction dans les 27 locales ; test unitaire du transform.
- Gates : `typecheck`, `lint`, `test:translations`, vitest.

### Lot 2 — Polices par défaut : Fira Sans & Fira Code

- Embarquer les woff2 dans le dépôt (source : `/opt/cpge/assets/polices/files/`,
  déjà extraites) sous `public/fonts/` — servi à la racine `/fonts/…`.
- Déclarer les `@font-face` (familles exactes « Fira Sans » / « Fira Code »,
  clés du display, `unicode-range` latin + latin-ext) — modèle des
  `fira-*.css` cpge, revus pour le socle.
- Brancher Fira Sans comme sans par défaut du socle (variables
  `--font-sans` / `--font-mono` du thème, piles `font-family`) et Fira Code
  pour les blocs de code / mono.
- Gates + bascule + recette responsive (règle du socle : polices vérifiées
  sur téléphone).

### Lot 3 — n'embarquer que `fr` et `en`

**Le constat qui l'ouvre.** Ajouter trois clés au module `sis` a produit un
diff de **98 000 lignes** — deux fois, avant qu'on en comprenne la cause. Le
symptôme immédiat était les fins de ligne (les fichiers sont en CRLF, une
réécriture Python les convertit), mais ce n'est pas la racine : la racine est
qu'une clé de deux mots doit être écrite dans **27 fichiers**.

**La racine, et elle est triple.** « Les locales » est défini à trois endroits
qui ne se parlent pas :

| Où | Ce que ça décide |
| --- | --- |
| `i18n/routing.ts` — `SUPPORTED_LOCALES` | ce que l'application **sert** (27) |
| `i18n/request.ts` — un `switch` de 27 imports statiques | ce qu'elle **charge** |
| `lib/__tests__/translations.test.ts` — `readdirSync(locales/)` | ce que la porte **vérifie** |

Trois sources pour un seul fait, et **la porte vérifie le dossier, pas ce
qu'on sert**. C'est elle qui oblige à écrire partout : une clé absente d'`uk`
fait rougir la suite, même si personne ne sert `uk`. Réduire la liste servie
sans toucher à la porte ne corrigerait rien — ce serait le colmatage.

**La correction, à la racine :**

1. `SUPPORTED_LOCALES` devient `['en', 'fr']` — la seule liste qui décide ;
2. `i18n/request.ts` réduit son `switch` aux deux mêmes ;
3. **la porte suit `routing.locales` au lieu de lire le dossier.** C'est le
   geste qui empêche la rechute : elle vérifie ce qu'on sert, et une locale
   qu'on ne sert pas cesse d'être une dette.

**Le risque, et pourquoi on ne supprime rien.** Effacer les 25 dossiers
créerait un conflit `delete/modify` à **chaque montée de version amont** qui y
touche — et Bulwark les fait vivre à chaque version. Sur un fork qui suit
l'amont, c'est une friction qui revient sans fin. Donc : **les fichiers
restent où ils sont**, l'amont continue de les nourrir, et nous cessons
simplement de les servir et de les vérifier. Le dossier redevient l'affaire de
Bulwark.

C'est l'option de repli que Sadik a nommée, et l'examen montre qu'elle est en
réalité la meilleure : elle atteint le but (plus rien n'entre hors `en` et
`fr`) sans rien casser en amont. Prix accepté : `locales/` garde 5 Mo dont on
n'en sert que 0,4.

**À constater avant d'agir** — ce sont les endroits où un colmatage se
cacherait :

- `i18n/direction.ts` (RTL `ar`/`he`/`fa`) devient inerte : le constater, **ne
  pas le supprimer** — il est d'amont et ne gêne pas ;
- le sélecteur de langue des réglages : qu'il énumère `routing.locales` et non
  le dossier ;
- `NEXT_PUBLIC_DEFAULT_LOCALE=fr` (passé en `BUILD_ARGS`) doit rester valide ;
- `lib/deep-links.ts` et `lib/browser-navigation.ts`, qui manipulent des
  préfixes de locale.

**La règle qui en découle, et qui vaut dès maintenant pour le SIS** : tout
libellé, toute infobulle, tout texte visible passe par le système de locales —
**jamais de chaîne en dur**. Vérifié le 19 sept. : `components/sis/*` ne
contient aucun texte visible hors `t()`. Une nuance à surveiller : les clés
**dynamiques** (``t(`theme_${id}`)``) échappent à la vérification statique de la
porte, qui ne voit que les littéraux — elles existent, mais rien ne le
garantit à la compilation.

## Reste

- lot 1 : validation visuelle « rédige un mail en grec, reçois-le en second
  compte » — recette, pas code ;
- lot 3 : l'ensemble — posé le 19 sept., aucune tâche exécutée ;
- modules SIS/LMS, import markdown → nœuds math ;
- signatures (sanitizer signature plus strict).

## Livraison

Bascule par `scripts/bascule.sh` une fois les gates vertes, puis recette
responsive sur téléphone. Étapes du lot 1 et du lot 2 en autant de commits
(Chantier: 0.01).

## État

- [ ] plan lu
- [x] lot 1 (fait avant la numérotation — voir journal)
- [x] lot 2
- [ ] lot 3 — n'embarquer que fr et en (posé le 19 sept.)
- [ ] bascule