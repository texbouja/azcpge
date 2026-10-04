#!/bin/sh
# **Les images épinglées, comparées à l'amont** (0.10.5, I3), chaque mois.
#
# Chaque image se désigne par son étiquette et son empreinte
# (`postgres:16-alpine@sha256:…`) : elle ne change que par un commit. Ce
# script dit, pour chacune, si l'étiquette désigne aujourd'hui une autre
# empreinte. **Il ne change rien** : monter une image reste une décision, et
# un commit.
#
#   images-a-jour.sh            dit ce qui a bougé
#   images-a-jour.sh --alerter  et le fait sonner une fois (priorité basse)
#
# Overleaf (`sharelatex/sharelatex:ext-ce`) est construit ici : son étiquette
# ne bouge qu'à une reconstruction, et il n'a pas d'empreinte à épingler.
set -u
ICI="$(cd "$(dirname "$0")" && pwd)"
RACINE="$ICI/.."
D="sudo -u deploy -- docker"
ALERTER=0
[ "${1:-}" = "--alerter" ] && ALERTER=1

epinglees() {
  { cat "$RACINE/Dockerfile" "$RACINE/infra/sis/docker-compose.yaml" "$RACINE"/scripts/*.sh
    sudo -u deploy -- cat /opt/overleaf/docker-compose.yaml; } 2>/dev/null |
    grep -oE '[a-z0-9./_-]+:[A-Za-z0-9._-]+@sha256:[0-9a-f]{64}' | sort -u
}

bouge=""
for ref in $(epinglees); do
  etiquette="${ref%@*}"
  posee="${ref#*@}"
  amont="$($D buildx imagetools inspect "$etiquette" --format '{{.Manifest.Digest}}' 2>/dev/null)"
  if [ -z "$amont" ]; then
    echo "$etiquette : amont illisible"
  elif [ "$amont" = "$posee" ]; then
    echo "$etiquette : à jour"
  else
    echo "$etiquette : a bougé ($amont)"
    bouge="$bouge $etiquette"
  fi
done

if [ "$ALERTER" -eq 1 ]; then
  if [ -n "$bouge" ]; then
    "$ICI/alerter.sh" images 2 "Images à monter" "Nouvelle empreinte en amont :$bouge"
  else
    "$ICI/alerter.sh" --oublier images
  fi
fi
