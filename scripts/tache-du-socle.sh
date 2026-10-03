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
# La crontab, au basculement (à la place des rappeler-*.sh) :
#   */5  * * * * /opt/azcpge/scripts/tache-du-socle.sh rappel-appel --pour-de-vrai  >> /tmp/rappel-appel.log 2>&1
#   */15 * * * * /opt/azcpge/scripts/tache-du-socle.sh rappel-cahier --pour-de-vrai >> /tmp/rappel-cahier.log 2>&1
#   30 3 * * *  /opt/azcpge/scripts/tache-du-socle.sh roles --pour-de-vrai         >> /tmp/copie-des-roles.log 2>&1
#   */15 * * * 5,6 /opt/azcpge/scripts/tache-du-socle.sh rappel-programme --pour-de-vrai >> /tmp/rappel-programme.log 2>&1
#   */15 * * * 6,0 /opt/azcpge/scripts/tache-du-socle.sh rappel-rapports --pour-de-vrai  >> /tmp/rappel-rapports.log 2>&1
#   45 3 * * *  /opt/azcpge/scripts/tache-du-socle.sh plafonds --pour-de-vrai          >> ~/.local/state/azcpge-alertes/plafonds.log 2>&1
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
