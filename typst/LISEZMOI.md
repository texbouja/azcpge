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

## Ajouter un paquet

**`@preview` est proscrit.** Il se résout par le réseau, à la composition :
vérifié sur l'image, Typst télécharge alors depuis un dépôt extérieur. Un
bulletin qui ne s'imprime pas parce qu'un serveur distant est en panne n'est
pas acceptable, et la version obtenue n'est épinglée par rien.

**`@local` ne touche jamais le réseau** — vérifié : un paquet absent rend
aussitôt `package not found`, sans aucun appel sortant.

Un paquet local se range sous `paquets/local/<nom>/<version>/` avec un
`typst.toml` :

```toml
[package]
name = "mon-paquet"
version = "0.1.0"
entrypoint = "lib.typ"
```

et s'importe `#import "@local/mon-paquet:0.1.0": *`.

Pour reprendre un paquet de `@preview`, on le recopie ici sous `local/` — code
compris. Ce n'est pas un contournement : c'est ce qui **épingle** sa version
avec l'image, comme le binaire lui-même.

> **Second verrou.** `TYPST_PACKAGE_CACHE_PATH` pointe sur un chemin qui
> n'existe pas. Un `@preview` oublié tente encore l'appel réseau — Typst 0.15
> n'a pas de mode hors-ligne — mais **ne peut pas aboutir** : la composition
> échoue au lieu de dépendre en silence d'un service extérieur.
