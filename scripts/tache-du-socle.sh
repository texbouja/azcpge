#!/bin/sh
# Frappe à une tâche du socle (chantier 0.15, lot 7) — le cron après le
# basculement de l'identité. Aucun mot de passe : la tâche agit dans le socle,
# au nom de TACHES_COMPTE, par un jeton qu'il se signe.
#
#   scripts/tache-du-socle.sh rappel-appel [--pour-de-vrai]
#   scripts/tache-du-socle.sh rappel-cahier [--pour-de-vrai]
#   scripts/tache-du-socle.sh roles [--pour-de-vrai]
#   scripts/tache-du-socle.sh rappel-programme [--pour-de-vrai]
#   scripts/tache-du-socle.sh rappel-rapports [--pour-de-vrai]
#   scripts/tache-du-socle.sh plafonds [--pour-de-vrai]
#
# Chaque tâche a sa minuterie, dans `exploitation/taches/` (0.10.5).
set -eu

TACHE=${1:?usage : tache-du-socle.sh <tache> [--pour-de-vrai]}
VRAI=""
[ "${2:-}" = "--pour-de-vrai" ] && VRAI="?pour-de-vrai=1"

ENV_FILE=${AZCPGE_ENV:-/opt/secrets/azcpge.env}
SOCLE=${AZCPGE_LOCAL:-http://127.0.0.1:3095}
SECRET=$(grep '^TACHES_SECRET=' "$ENV_FILE" | head -1 | cut -d= -f2-)
[ -n "$SECRET" ] || { echo "TACHES_SECRET manque dans $ENV_FILE." >&2; exit 2; }

printf '%s %s\n' "$(date -u +%FT%TZ)" "$TACHE"
# Le secret passe par l'entrée standard de curl, jamais par la ligne de commande
# (qu'un `ps` montrerait).
printf 'x-tache-secret: %s\n' "$SECRET" | curl -fsS -X POST -H @- "$SOCLE/api/taches/$TACHE$VRAI"
