# Typst — polices et paquets

Ce dossier entre **tel quel dans l'image** (`COPY typst/ /app/typst/`), et
c'est là que Typst va chercher. Rien n'est téléchargé à la composition d'un
bulletin : un document officiel ne dépend pas d'un service extérieur au moment
où on l'imprime.

## Ajouter une police

Déposer le `.ttf` ou le `.otf` dans `polices/`, puis basculer.

```sh
cp MaPolice-Regular.ttf typst/polices/
scripts/bascule.sh
```

Typst **fouille récursivement** les dossiers de `TYPST_FONT_PATHS` — les
sous-dossiers sont donc permis, et une famille se range comme on veut. Le nom
à employer dans le gabarit est le **nom de famille**, pas le nom de fichier :

```sh
sudo -u deploy -- docker exec azcpge typst fonts --variants
```

`Liberation Sans`, `Liberation Serif` et `Liberation Mono` sont déjà là — le
`Dockerfile` ajoute le paquet Alpine `font-liberation` au chemin de recherche,
sans le recopier.

**Les polices du système sont ignorées** (`TYPST_IGNORE_SYSTEM_FONTS`) : seuls
comptent les chemins déclarés et les quatre polices qu'embarque Typst. Une
police installée un jour pour autre chose ne doit pas déplacer une mise en
page qui fait foi.

## Les polices du centre

| famille | fichiers | rôle |
| --- | --- | --- |
| FiraGO | `FiraGO-{Regular,Italic,Medium,SemiBold,Bold,BoldItalic}.ttf` (v1.001, OFL — `OFL-FiraGO.txt`) | le texte, toutes écritures (latin, arabe, hébreu…) |
| Fira Sans Condensed | `FiraSansCondensed-SemiBold.ttf` (OFL — `OFL-FiraSans.txt`) | les cartouches (`etroit`) : FiraGO n'a pas de condensé |
| Fira Math | `FiraMath-Regular.otf` (v0.3.4, OFL — `OFL-FiraMath.txt`) | les formules |

**Le texte est en FiraGO** (6 nov. 2026) : Fira Sans étendue à l'arabe et à
d'autres écritures, une seule famille pour tout document. `police` (le
paquet du centre) vaut `"FiraGO"` ; `etroit` prend
`("Fira Sans", "FiraGO")` à `stretch: 75%` — le condensé, FiraGO en relais
pour une lettre qu'il n'a pas.

**Les formules sont en Fira Math partout** : `composer` (`lib/sis/typst.ts`)
pose en tête de chaque source
`#show math.equation: set text(font: ("Fira Math", "New Computer Modern Math"))`.
New Computer Modern Math, embarquée par Typst, prend le relais des glyphes
que Fira Math n'a pas (les lettres calligraphiques). Fira Math n'existe qu'en
*Regular*. Aucun paquet n'est nécessaire — un paquet Typst ne peut pas
fournir de police.

**Le sens d'écriture** se pose bloc par bloc : `lib/sis/blocs-par-sens.ts`
coupe le Markdown avant cmarker, et un bloc arabe se rend sous
`set text(dir: rtl, lang: "ar")` ; une appréciation en texte simple prend le
sien par `sens-de` (paquet du centre).

## Ajouter un paquet

**Aucun paquet ne se télécharge à la composition.** Un bulletin qui ne
s'imprime pas parce qu'un serveur distant est en panne n'est pas acceptable,
et une version obtenue au moment de composer n'est épinglée par rien. Tout
paquet vit donc **dans le dépôt**, sous `paquets/`, et entre dans l'image avec
lui, comme le binaire.

Deux sortes de paquets, deux dossiers :

| | où | comment il s'importe |
| --- | --- | --- |
| **le nôtre** (`azcpge`) | `paquets/local/<nom>/<version>/`, écrit ici | `#import "@local/azcpge:0.1.0": *` |
| **un paquet du catalogue** (`cmarker`, `mitex`…) | `paquets/preview/<nom>/<version>/`, recopié | `#import "@preview/cmarker:0.1.10"`, **sous son nom d'origine** |

### Un paquet du catalogue : une commande

```sh
node scripts/paquets-typst.mjs ajouter cmarker:0.1.10 mitex:0.2.7
```

Le script télécharge l'archive publiée, la range sous `paquets/preview/`, et
inscrit au **verrou** (`paquets/verrou.json`) sa source, son empreinte
SHA-256, sa licence et la version de Typst qu'il exige :

- **les dépendances suivent** : chaque `@preview/…` que le paquet importe
  est recopié à son tour (éprouvé : `cetz` entraîne `oxifmt`) ;
- **un paquet qui exige un Typst plus récent** que le binaire épinglé
  (`.build/typst.version`) est refusé ;
- **la licence se lit au verrou** avant de commiter : un paquet du catalogue
  entre dans l'image du centre.

Puis on commite `paquets/preview/<nom>/` et le verrou ensemble, et on bascule.

```sh
node scripts/paquets-typst.mjs verifier   # l'archive publiée et la copie n'ont pas bougé
```

**Le garde-fou est un test** (`lib/__tests__/typst-paquets.test.ts`) :
- le verrou et les dossiers recopiés doivent se répondre ;
- tout `@preview/…` cité dans le code (`lib/`, `app/`) ou dans un paquet
  doit être recopié.

Un paquet ajouté à la main, ou cité sans être recopié, fait échouer le test.

### Pourquoi le nom d'origine, et pas une copie sous `local/`

Typst cherche un paquet d'abord dans `TYPST_PACKAGE_PATH`, **quel que soit
son espace de noms** : `@preview/cmarker:0.1.10` se trouve sous
`paquets/preview/cmarker/0.1.10/` sans aucun appel réseau (mesuré au
chantier 0.22, cache pointé sur un chemin absent). Garder le nom d'origine
laisse intacts les imports **entre** paquets du catalogue. Renommer un
paquet en `@local` les casserait tous.

> **Second verrou.** `TYPST_PACKAGE_CACHE_PATH` pointe sur un chemin qui
> n'existe pas. Un `@preview` cité sans être recopié tente encore l'appel
> réseau — Typst 0.15 n'a pas de mode hors-ligne — mais **ne peut pas
> aboutir** : la composition échoue au lieu de dépendre en silence d'un
> service extérieur. Le test l'arrête avant, au poste.

## Un document du SIS, la forme qu'il prend

Le bulletin (chantier 0.04) n'est pas le seul document que le SIS produira :
les planches de colle et leurs comptes rendus (chantier 0.22) suivront. Pour
qu'aucun des deux ne fige la chaîne autour de sa propre forme, la coupe est
toujours la même, à trois étages :

| étage | porte | ne connaît pas |
| --- | --- | --- |
| `@local/azcpge` (`paquets/local/azcpge/…/lib.typ`) | le **style** : couleurs, police, mise en page, primitives (`bandeau`, `voix`, `nombre`, `rang`, …) | le nom d'un document, d'une matière, d'un champ métier |
| `lib/sis/<document>.ts` (ex. `bulletin.ts`) | la **source Typst d'un document** : quels champs vont dans quel `bandeau`, quelle table, quelle `voix` | comment ces primitives se dessinent |
| `app/api/sis/.../route.ts` | l'**assemblage** : lire les données, composer, décider qui a le droit de le demander, journaliser | tout le reste |

**Chaque document neuf ajoute un fichier au deuxième étage, jamais une
fonction spécialisée au premier.** Le style package ne s'est pas mis à
connaître « l'élève » ou « le conseil » en écrivant le bulletin — `bandeau`
prend des champs quelconques et une vedette optionnelle ; c'est
`lib/sis/bulletin.ts` qui sait que *ses* champs s'appellent Élève, Classe,
Rang général. Une planche de colle appelle le même `bandeau` avec Matière,
Colleur, Créneau, Salle, sans toucher au paquet — c'est vérifié, voir le
journal du chantier 0.04.

**Signe qu'une primitive a dérivé vers un seul document** : son nom porte le
vocabulaire de ce document (`identite`, `mot-du-conseil` l'ont fait, et ont
été généralisées en `bandeau`, `voix`). Un nom de fonction qui ne survivrait
pas à un second document est à reprendre avant que ce second document
n'arrive.
