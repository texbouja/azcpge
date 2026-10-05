#!/bin/sh
# Pose une boîte Stalwart par l'admin de secours (0.22.3).
#   scripts/poser-une-boite.sh <adresse> "<Prénom NOM>"
# L'admin de secours se lit dans le coffre, par qui en a le droit ; il n'est
# ni affiché ni écrit.
set -eu
cd "$(dirname "$0")/.."
fichier=$(grep -ls '^STALWART_RECOVERY_ADMIN=' /opt/secrets/* 2>/dev/null | head -1 || true)
if [ -z "$fichier" ]; then
  echo "L'admin de secours n'est lisible dans aucun fichier du coffre pour $(id -un)." >&2
  echo "Relancer en préfixant : sudo -u deploy -- $0 $*" >&2
  exit 1
fi
set -a
eval "$(grep -E '^STALWART_(RECOVERY_ADMIN|URL)=' "$fichier")"
set +a
exec npx tsx scripts/poser-une-boite.ts "$@"
