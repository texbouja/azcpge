# 0.30 — La banque de planches

Sadik, 6 oct. 2026. Un fichier Markdown par thème, plusieurs planches
numérotées (`## Planche 3`), qu'on inclut sélectivement dans une planche de
colle par wikilink : `![[Séries entières#Planche 3]]`. Suite de 0.22.9,
qui pose le dépôt de la séance et la syntaxe `![[ ]]`.

## Arbitré (6 oct.)

1. **Les planches d'un fichier sont numérotées** : `## Planche 1`,
   `## Planche 2`… — le titre est l'ancre, unique dans son fichier.
2. **Un fichier entré dans la banque est gelé.** Et **l'inclusion
   intègre** : le contenu ciblé est **copié dans la planche de colle** au
   moment de l'inclusion, pas lié — sinon les rapports PDF se
   fausseraient.
3. **L'édition des `.md` se fait hors plateforme** pour l'instant, sans
   fermer la porte à une édition interne. À explorer : **WOPI**, pour ouvrir
   un `.md` de *Files* (Bulwark) dans CodeMirror. Un **composant CodeMirror
   complet**, avec un rendu Markdown + KaTeX, entrera dans la plateforme ; ce
   rendu pourrait se **publier dans le LMS**.
4. **Renommer** relève du gel : un fichier de la banque ne se renomme pas.

## Arbitré (7 oct.)

5. **Une banque par colleur** — la sienne ; un partage avec les collègues
   de la matière pourra venir plus tard.
6. **La source se garde en commentaire** : le texte copié est précédé de
   `<!-- banque: Séries entières#Planche 3 -->`, visible dans l'éditeur,
   absent du rendu et du PDF. Rien en base.
7. **Corriger, c'est retirer puis redéposer** : un fichier se retire de la
   banque (le même nom redevient libre) ; les planches de colle qui l'ont
   inclus gardent leur copie.

## La forme

**Un fichier de la banque** : un `.md` et les images qu'il inclut, déposés
d'un geste. Son nom est celui du `.md` sans l'extension ; il est unique dans
la banque du colleur et ne porte ni `[`, `]`, `#`, `|`. Ses planches sont
ses titres `## Planche N` ; un fichier sans planche, ou qui en numérote deux
pareil, ou qui inclut une image absente du dépôt, est refusé.

**Le gel** : le texte du `.md` se garde en base au dépôt — c'est lui que
l'inclusion copie. Les fichiers vivent aussi dans le Drive, sous
`banques/<colleur>/<nom>/` du compte `lms`, où le colleur les lit sans
pouvoir les changer : la plateforme les écrit au nom de `sisadmin@` (les
tâches du socle le font déjà), le colleur n'en a que la lecture (éprouvé,
journal du 7 oct.).

**Une planche** : le texte qui suit son titre, jusqu'au titre suivant de
même niveau ou plus haut — le titre lui-même n'est pas copié (la planche de
colle a déjà son en-tête).

**L'inclusion** (Markdown seul) : `![[Séries entières#Planche 3]]`.

- Dans l'éditeur, `[[` propose aussi les planches de la banque ; le choix
  copie aussitôt le texte, précédé du commentaire de source.
- Les images que la planche inclut entrent au dépôt de la séance ; un nom
  déjà pris y est renommé (`figure-2.png`), et le texte copié suit.
- Un lien tapé à la main se résout à l'enregistrement, de même. Ce qui ne
  se résout pas reste visible comme introuvable dans l'aperçu.
- Une planche de la banque qui en inclut une autre : non pour l'instant —
  refusé au dépôt.

**L'écran** : *Ma banque*, dans la section *Colles* du LMS, pour qui colle —
les fichiers, leurs planches, *Déposer*, *Retirer*.

## Plus tard

- **WOPI**, le composant Markdown + KaTeX complet, la publication du rendu
  dans le LMS : l'édition reste hors plateforme pour l'instant (arbitré,
  point 3).
- Le partage d'une banque avec les collègues de la matière.
- L'inclusion dans le mode *Texte* (TipTap).

## Lots

| lot | |
| --- | --- |
| 1 | l'épreuve du gel : écrire au nom de `sisadmin@`, lire seulement au nom du colleur |
| 2 | la banque : le dépôt, le retrait, la lecture des planches |
| 3 | l'écran *Ma banque* |
| 4 | l'inclusion dans la planche Markdown |
