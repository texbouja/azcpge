#!/bin/sh
# **La copie hors de la machine** (chantier 0.10.7, lot 1).
#
# Une nuit de `sauvegarde-nuit` part dans le stockage d'objets, **chiffrée
# avant de partir** (restic) : seul ce qui a changé depuis la veille
# s'envoie. La garde distante est la garde longue — sept nuits, huit
# semaines, un an ; la machine n'en garde que trois (`sauvegarder-la-nuit.sh`).
#
#   copier-hors-machine.sh nuit AAAA-MM-JJ   envoie la nuit, puis la garde distante
#   copier-hors-machine.sh init              crée le dépôt chiffré, puis y envoie
#                                            les nuits déjà sur la machine
#   copier-hors-machine.sh etat              les nuits gardées au loin
#   copier-hors-machine.sh verifier [part]   relit une part des données au loin (10 %)
#   copier-hors-machine.sh descendre <vol>   la dernière nuit, ramenée dans un volume
#                                            (`<vol>/nuit/`) — l'épreuve du mois
#   copier-hors-machine.sh overleaf AAAA-MM-JJ
#                                            les données d'Overleaf, fichier par fichier,
#                                            envoyées par différence (0.10.9, lot 2)
#   copier-hors-machine.sh releve-local      ce que portent les données d'Overleaf sur la
#                                            machine : par dossier, fichiers et octets
#   copier-hors-machine.sh releve-overleaf AAAA-MM-JJ
#                                            ce que la copie d'Overleaf de cette nuit porte,
#                                            au format du relevé de la nuit
#   copier-hors-machine.sh descendre-overleaf AAAA-MM-JJ <vol> <chemin>
#                                            une part de cette copie, ramenée dans un volume
#
# **Overleaf, par ses fichiers** (0.10.9, lot 2) : ses projets peuvent
# peser 50 à 100 Go. Une archive de tout le volume, chaque nuit, relirait
# tout et tiendrait trois fois cette place sur la machine ; ses fichiers
# partent tels quels, et restic n'envoie que ce qui a changé. Aucune copie
# d'Overleaf ne reste sur la machine : sa garde est au loin.
#
# Appelé par `sauvegarder-la-nuit.sh`, qui alerte en cas d'échec. Sous
# `ubuntu`, Docker par `deploy`. Le dépôt, son mot de passe et les clés du
# stockage viennent du coffre, lus par Docker lui-même (`--env-file`) :
# jamais sur une ligne de commande.
#
#   DEPOT_LOCAL=<volume> ENV_RESTIC=<fichier> copier-hors-machine.sh …
#                                            l'épreuve, sur un dépôt local
set -eu

VOLUME="${VOLUME:-sauvegardes-nuit}"
OVERLEAF_DONNEES="${OVERLEAF_DONNEES:-/opt/overleaf/donnees}"
ENV_RESTIC="${ENV_RESTIC:-/opt/secrets/restic.env}"
DEPOT_LOCAL="${DEPOT_LOCAL:-}"
IMAGE_RESTIC="restic/restic:0.19.1@sha256:136600b6ff6843d61d355f7f71f460a166429f35de6fd11b568fece3c9a4d510"
D="sudo -u deploy -- docker"

# L'hôte est nommé : dans un conteneur, restic prendrait son nom au hasard,
# et la garde ne reconnaîtrait plus les nuits d'une même machine.
restic() {
  depot=""; [ -n "$DEPOT_LOCAL" ] && depot="-v $DEPOT_LOCAL:/depot"
  # shellcheck disable=SC2086
  $D run --rm --env-file "$ENV_RESTIC" -e RESTIC_HOST=azcpge -e RESTIC_CACHE_DIR=/cache \
    -v restic-cache:/cache $depot "$@"
}

# Une nuit, montée seule à un chemin fixe : le même chemin d'une nuit à
# l'autre, pour que restic reconnaisse la veille et n'envoie que la différence.
envoyer() {
  nuit="$1"
  # La date d'une nuit envoyée après coup : un seul argument, espace comprise.
  if [ -n "${2:-}" ]; then set -- --time "$2"; else set --; fi
  restic --mount "type=volume,src=$VOLUME,dst=/nuit,volume-subpath=$nuit,readonly" \
    "$IMAGE_RESTIC" backup /nuit --tag nuit --tag "$nuit" --quiet "$@"
}

# Un restic interrompu laisse son verrou au loin : `backup` passe outre, `forget`
# et `check` non (incident du 21 oct.). `unlock` ne retire que les verrous dont
# l'auteur ne vit plus.
deverrouiller() { restic "$IMAGE_RESTIC" unlock --quiet; }

garder() {
  deverrouiller
  restic "$IMAGE_RESTIC" forget --tag nuit --keep-daily 7 --keep-weekly 8 --keep-monthly 12 --quiet
  restic "$IMAGE_RESTIC" forget --tag overleaf --keep-daily 7 --keep-weekly 8 --keep-monthly 12 --prune --quiet
}
# La copie d'Overleaf d'une nuit : celle qui porte les deux étiquettes.
copie_overleaf() { echo "--tag overleaf,$1"; }

case "${1:-}" in
  nuit)
    nuit="${2:?la nuit, AAAA-MM-JJ}"
    envoyer "$nuit"
    garder
    ;;
  init)
    restic "$IMAGE_RESTIC" init
    # Les nuits déjà sur la machine partent, chacune à sa date : la garde
    # distante les traite comme si elles étaient parties chaque nuit.
    nuits="$($D run --rm -v "$VOLUME":/s:ro alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6 ls -1 /s \
      | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' || true)"
    for n in $nuits; do envoyer "$n" "$n 02:30:00"; echo "envoyée : $n"; done
    garder
    ;;
  verifier)
    deverrouiller
    restic "$IMAGE_RESTIC" check --read-data-subset "${2:-10%}" --quiet
    ;;
  descendre)
    vol="${2:?le volume où la ramener}"
    restic -v "$vol":/r "$IMAGE_RESTIC" restore latest --tag nuit --target /r --quiet
    ;;
  overleaf)
    nuit="${2:?la nuit, AAAA-MM-JJ}"
    # Le même chemin d'une nuit à l'autre, pour que seule la différence parte.
    restic -v "$OVERLEAF_DONNEES":/overleaf:ro "$IMAGE_RESTIC" backup /overleaf \
      --exclude /overleaf/lost+found --tag overleaf --tag "$nuit" --quiet
    garder
    ;;
  releve-local)
    # Le même format que `releve-overleaf`, trié de même : l'épreuve compare l'un à l'autre.
    $D run --rm -v "$OVERLEAF_DONNEES":/a:ro alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6 sh -euc '
      cd /a && find . -path ./lost+found -prune -o -type f -exec stat -c "%s %n" {} + \
        | awk "{ n = split(\$2, p, \"/\"); d = (n > 2) ? p[2] : \"(racine)\"; f[d]++; o[d] += \$1; f[\"total\"]++; o[\"total\"] += \$1 }
               END { for (k in f) print k, f[k], o[k] }" | LC_ALL=C sort'
    ;;
  releve-overleaf)
    nuit="${2:?la nuit, AAAA-MM-JJ}"
    # shellcheck disable=SC2046
    restic "$IMAGE_RESTIC" ls --json latest $(copie_overleaf "$nuit") | python3 -c '
import json, sys
parts = {}
for ligne in sys.stdin:
    n = json.loads(ligne)
    if n.get("struct_type") != "node" or n.get("type") != "file":
        continue
    morceaux = n["path"].strip("/").split("/")
    for cle in (morceaux[1] if len(morceaux) > 2 else "(racine)", "total"):
        f, o = parts.get(cle, (0, 0))
        parts[cle] = (f + 1, o + n.get("size", 0))
for cle in sorted(parts, key=lambda c: c.encode()):
    print(cle, *parts[cle])'
    ;;
  descendre-overleaf)
    nuit="${2:?la nuit, AAAA-MM-JJ}"; vol="${3:?le volume où la ramener}"; chemin="${4:?le chemin, ex. /overleaf/mongo}"
    # shellcheck disable=SC2046
    restic -v "$vol":/r "$IMAGE_RESTIC" restore latest $(copie_overleaf "$nuit") --include "$chemin" --target /r --quiet
    ;;
  etat)
    restic "$IMAGE_RESTIC" snapshots --tag overleaf --compact
    restic "$IMAGE_RESTIC" snapshots --tag nuit --compact
    restic "$IMAGE_RESTIC" stats --mode raw-data --quiet
    ;;
  *)
    echo "usage : $0 nuit AAAA-MM-JJ | overleaf AAAA-MM-JJ | releve-overleaf AAAA-MM-JJ | init | etat | verifier [part] | descendre <volume> | descendre-overleaf AAAA-MM-JJ <volume> <chemin>" >&2
    exit 2
    ;;
esac
