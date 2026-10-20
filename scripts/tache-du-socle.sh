#!/bin/sh
# Frappe à une tâche du socle (chantier 0.15, lot 7) — le cron après le
# basculement de l'identité. Aucun mot de passe : la tâche agit dans le socle,
# au nom de TACHES_COMPTE, par un jeton qu'il se signe.
#
#   scripts/tache-du-socle.sh horloge [--pour-de-vrai]   ce que l'agenda du SIS dit échu
#   scripts/tache-du-socle.sh roles [--pour-de-vrai]
#   scripts/tache-du-socle.sh plafonds [--pour-de-vrai]
#   scripts/tache-du-socle.sh overleaf-cree --pour-de-vrai 'adresse=x%40centre'   (0.07.1)
#   scripts/tache-du-socle.sh poser-dans-files --pour-de-vrai 'chemin=…' Sujet.md   (0.64 : un fichier en corps)
#   scripts/tache-du-socle.sh joindre-au-mur --pour-de-vrai 'genre=article&id=…&nom=guide.md' guide.md   (0.66)
#
# Une seule minuterie les fait battre, `azcpge-horloge` (0.10.6) : l'agenda
# vit dans le SIS (`lib/horloge/agenda.ts`).
set -eu

TACHE=${1:?usage : tache-du-socle.sh <tache> [--pour-de-vrai]}
VRAI=""
[ "${2:-}" = "--pour-de-vrai" ] && VRAI="?pour-de-vrai=1"
# Un paramètre de plus, déjà encodé par l'appelant (`adresse=…`).
if [ -n "${3:-}" ]; then
  if [ -n "$VRAI" ]; then VRAI="$VRAI&$3"; else VRAI="?$3"; fi
fi

ENV_FILE=${AZCPGE_ENV:-/opt/secrets/azcpge.env}
SOCLE=${AZCPGE_LOCAL:-http://127.0.0.1:3095}
SECRET=$(grep '^TACHES_SECRET=' "$ENV_FILE" | head -1 | cut -d= -f2-)
[ -n "$SECRET" ] || { echo "TACHES_SECRET manque dans $ENV_FILE." >&2; exit 2; }

printf '%s %s\n' "$(date -u +%FT%TZ)" "$TACHE"
# Le secret passe par l'entrée standard de curl, jamais par la ligne de commande
# (qu'un `ps` montrerait).
# Un fichier, en quatrième argument : le corps de la requête.
if [ -n "${4:-}" ]; then
  printf 'x-tache-secret: %s\n' "$SECRET" | curl -fsS -X POST -H @- -H 'content-type: application/octet-stream' --data-binary @"$4" "$SOCLE/api/taches/$TACHE$VRAI"
else
  printf 'x-tache-secret: %s\n' "$SECRET" | curl -fsS -X POST -H @- "$SOCLE/api/taches/$TACHE$VRAI"
fi
