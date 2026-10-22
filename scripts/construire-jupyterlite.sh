#!/usr/bin/env bash
# **Construire JupyterLite, à part** (chantier 0.70.4).
#
# Comme Overleaf et le relais de notifications : l'image se construit par ce
# geste, la bascule ne fait que la lancer. Elle porte le nom de ce qu'elle
# contient — `jupyterlite:<commit>`, le dernier commit qui touche ses
# sources — et le compose l'épingle.
#
#   scripts/construire-jupyterlite.sh            construit, dit l'étiquette à épingler
#   scripts/construire-jupyterlite.sh --nom      l'étiquette seule, sans rien construire
#
# Sous `deploy`, dans un tmux détaché : la première construction télécharge
# Pyodide et dure plusieurs minutes.
#
#   sudo -u deploy -- bash -lc 'tmux new-session -d -s jupyterlite \
#     "scripts/construire-jupyterlite.sh 2>&1 | tee /tmp/jupyterlite.log"'
set -euo pipefail
cd "$(dirname "$0")/.."

# Ses sources : le site, et ce qu'il reprend du socle — les polices et leurs @font-face.
SOURCES=(jupyterlite public/fonts app/fonts.css)
# `deploy` lit le dépôt d'`ubuntu` : l'exception vaut pour cet appel, la configuration n'est pas touchée.
git_() { git -c safe.directory="$PWD" "$@"; }

if [ -n "$(git_ status --porcelain -- "${SOURCES[@]}")" ]; then
  echo "Sources non commitées (${SOURCES[*]}) : l'étiquette ne dirait pas ce que l'image contient." >&2
  git_ status --short -- "${SOURCES[@]}" >&2
  exit 1
fi
ETIQUETTE="$(git_ log -1 --format=%H -- "${SOURCES[@]}" | cut -c1-7)"
IMAGE="jupyterlite:$ETIQUETTE"

if [ "${1:-}" = "--nom" ]; then
  echo "$IMAGE"
  exit 0
fi

if docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "— $IMAGE existe déjà."
else
  echo "— construction de $IMAGE"
  docker build --build-context polices=public/fonts --build-context feuilles=app -t "$IMAGE" jupyterlite
fi
echo "— à épingler dans docker-compose.deploy.yml : image: $IMAGE"
