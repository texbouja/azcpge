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

garder() {
  restic "$IMAGE_RESTIC" forget --tag nuit --keep-daily 7 --keep-weekly 8 --keep-monthly 12 --prune --quiet
}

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
    restic "$IMAGE_RESTIC" check --read-data-subset "${2:-10%}" --quiet
    ;;
  descendre)
    vol="${2:?le volume où la ramener}"
    restic -v "$vol":/r "$IMAGE_RESTIC" restore latest --tag nuit --target /r --quiet
    ;;
  etat)
    restic "$IMAGE_RESTIC" snapshots --tag nuit --compact
    restic "$IMAGE_RESTIC" stats --mode raw-data --quiet
    ;;
  *)
    echo "usage : $0 nuit AAAA-MM-JJ | init | etat | verifier [part] | descendre <volume>" >&2
    exit 2
    ;;
esac
