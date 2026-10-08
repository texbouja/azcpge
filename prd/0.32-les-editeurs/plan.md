# 0.32 — Les éditeurs

Sadik, 8 oct. 2026 : la banque de 0.30 ne devient exploitable qu'avec un
environnement d'édition complet. Figer un fichier à son dépôt s'est révélé
contraignant — pas même une coquille ne se corrige.

## Ce que le chantier livre

- **Une section *Éditeurs* dans le LMS**, deux écrans :
  - ***Markdown*** — CodeMirror d'un côté, la visionneuse de l'autre ;
  - ***Texte riche*** — TipTap.
- **Un stockage au nom du créateur, dans ses Files** : le dossier
  `Contenu/`. Directement par JMAP, au nom de qui écrit — pas par WOPI
  (journal).
- **Le contenu sert ailleurs** : les colles d'abord, par la banque, qui
  devient `Contenu/Banque/` ; les publications ensuite.
- **0.30 revu** : la banque n'est plus gelée ; *Modifier* ouvre un fichier
  dans l'éditeur.

## Arbitré (Sadik, 8 oct.)

1. **La visionneuse : les deux rendus.** À l'écran, Markdown + KaTeX à
   chaque frappe ; un bouton *PDF* compose par Typst le rendu exact, celui
   des planches et des rapports.
2. **Le dossier : `Contenu/`**, un nom sans accent, à la racine des Files
   du créateur. On peut y ranger des sous-dossiers.
3. **Les deux éditeurs enregistrent en `.md`.** Un document *Texte riche*
   s'ouvre aussi dans *Markdown*, s'inclut dans une planche, se compose en
   PDF. Ce que Markdown ne dit pas (couleurs, soulignement…) se perd.
4. **La banque vit dans les Files du colleur**, `Contenu/Banque/`,
   modifiable. La copie dans une planche de colle lit le fichier au moment
   de l'inclusion ; ce qui a déjà été copié ne change pas (0.30, point 2,
   tenu). Les dépôts de 0.30 y migrent.

## La forme

**Un document** : un `.md` de `Contenu/` (sous-dossiers compris) ; ses
images sont les fichiers de son dossier, appelés `![[figure.png]]` comme
dans une planche.

**L'éditeur Markdown** : la liste des documents, *Nouveau* ; le document
ouvert en deux panneaux — le texte, la visionneuse. `[[` propose les images
du dossier ; *Déposer* en ajoute. L'enregistrement est automatique, comme
celui des planches. Au téléphone, un panneau à la fois.

**L'éditeur Texte riche** : la même liste ; TipTap, le texte converti en
Markdown à l'enregistrement.

**La visionneuse à l'écran** montre une image par son nom (▣) ; le PDF la
compose.

**La banque** : *Ma banque* lit `Contenu/Banque/`. Un fichier y entre par
*Déposer* (un `.md` et ses images) ou par l'éditeur ; *Modifier* l'ouvre
dans l'éditeur ; un fichier sans planche `## Planche N` s'y montre sans
planche, au lieu d'être refusé. Le reste de 0.30 tient : la copie, sa
source en commentaire, les images versées au dépôt de la séance.

**La migration de la banque** se fait **à la première ouverture de *Ma
banque* par son auteur**, en son nom : ses fichiers de 0.30 sont écrits
dans `Contenu/Banque/`, puis retirés de la banque du centre. Aucun geste au
nom d'un autre. Les tables de 0.30 se retirent ensuite, à part.

**Les publications** : *Joindre depuis Contenu* compose le document en PDF
et le joint à la publication.

## Lots

| lot | |
| --- | --- |
| 1 | le dossier `Contenu/` : lire, créer, enregistrer, composer en PDF |
| 2 | les deux éditeurs, *Markdown* et *Texte riche*, un écran |
| 3 | une inclusion passe d'un éditeur à l'autre |
| 4 | la banque dans `Contenu/Banque/`, *Modifier*, la migration |
| 5 | joindre un document à une publication |
