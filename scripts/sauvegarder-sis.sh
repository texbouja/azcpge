#!/usr/bin/env bash
# Sauvegarde de la base SIS, dans un volume nommé Docker (0.10.1, lot 4).
#
# **Jamais dans l'arbre de travail.** Posées sous `.build/`, les sauvegardes
# entraient dans le contexte et le cache de chaque construction (incident du
# 28 sept.). Un volume nommé n'est lisible que par Docker, donc par `deploy`,
# et aucune construction ne le voit.
#
# Un vrai `pg_dump`, de la version de la base (postgres:16), dans un conteneur
# jetable sur le réseau de `sis-db` : la base ne publie aucun port, et on ne
# la touche pas. Le mot de passe passe par l'environnement, jamais par la
# ligne de commande (que `ps` montre).
#
#   sudo -u deploy -- scripts/sauvegarder-sis.sh [motif]     prend une sauvegarde
#   sudo -u deploy -- scripts/sauvegarder-sis.sh --liste     ce que le volume garde
#
# Rend sur la sortie standard, en dernière ligne : `<volume>:<fichier>`.
set -euo pipefail

VOLUME="${SIS_SAUVEGARDES_VOLUME:-sis-sauvegardes}"
# Les N plus récentes restent ; les autres s'effacent à chaque sauvegarde.
GARDER="${SIS_SAUVEGARDES_GARDER:-30}"
ENV_FILE="/opt/secrets/sis-db.env"
RESEAU="${SIS_RESEAU:-sis_default}"
IMAGE_PG="postgres:16-alpine@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685"

docker volume create "$VOLUME" >/dev/null

if [ "${1:-}" = "--liste" ]; then
  docker run --rm -v "$VOLUME":/sauvegardes:ro alpine:3@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6 ls -lh /sauvegardes
  exit 0
fi

motif="${1:-manuelle}"
case "$motif" in *[!a-z0-9-]*) echo "motif : minuscules, chiffres, tirets." >&2; exit 1 ;; esac

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

fichier="${motif}-$(date -u +%Y-%m-%dT%H-%M-%SZ).sql"
PGPASSWORD="$POSTGRES_PASSWORD" docker run --rm --network "$RESEAU" -e PGPASSWORD \
  -v "$VOLUME":/sauvegardes "$IMAGE_PG" sh -eu -c '
    pg_dump --no-owner -h sis-db -U "$1" -d "$2" -f "/sauvegardes/$3"
    test -s "/sauvegardes/$3"
    chmod 600 "/sauvegardes/$3"
    ls -1t /sauvegardes/*.sql | tail -n +"$(($4 + 1))" | xargs -r rm -f
  ' sh "$POSTGRES_USER" "$POSTGRES_DB" "$fichier" "$GARDER"

echo "$VOLUME:$fichier"
