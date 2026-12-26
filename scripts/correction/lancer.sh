#!/bin/sh
# **Lancer la correction d'un DS** (0.99, lots 8 et 11), sur demande, quand
# l'avis d'un DS ajouté a prévenu : l'environnement du socle vu depuis la
# machine — la base et Stalwart à l'adresse de leurs conteneurs, relue à
# chaque lancement —, puis `tache.ts`, par le Node du `.nvmrc`. En tmux, une
# correction durant des minutes par copie :
#
#   CORRECTION_ENV=<fichier d'environnement du socle> \
#   tmux new-session -d -s correction 'scripts/correction/lancer.sh \
#     --publication=<id> --appliquer 2>&1 | tee /tmp/correction.log'
#
# - `CORRECTION_ENV` (requis) : le fichier d'environnement que reçoit le
#   conteneur du socle, `CLÉ=valeur` par ligne. Le centre dit où il vit.
# - `CORRECTION_DOCKER` : la commande docker de qui lance (`docker` par
#   défaut ; `sudo -n -u <compte> -- docker` si docker appartient à un autre
#   compte).
# - `CORRECTION_SCRIPT` : le script à lancer, `tache.ts` par défaut ; un nom
#   se cherche dans ce dossier, un chemin absolu se prend tel quel.
set -eu
ici=$(dirname "$(realpath "$0")")
cd "$ici/../.."
[ -n "${CORRECTION_ENV:-}" ] && [ -r "$CORRECTION_ENV" ] || { echo "CORRECTION_ENV : le fichier d'environnement du socle, lisible" >&2; exit 2; }
DOCKER=${CORRECTION_DOCKER:-docker}
adresse() { $DOCKER inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$1" | cut -d' ' -f1; }
BASE=$(adresse sis-db)
MAIL=$(adresse stalwart)
[ -n "$BASE" ] && [ -n "$MAIL" ] || { echo "adresses des conteneurs introuvables" >&2; exit 2; }
# Le fichier se lit comme Docker le lit : une ligne `CLÉ=valeur`, la valeur
# telle quelle (des espaces sans guillemets n'y sont pas rares) — jamais par `.`.
while IFS= read -r ligne || [ -n "$ligne" ]; do
  case "$ligne" in [A-Za-z_]*=*) ;; *) continue ;; esac
  cle=${ligne%%=*}
  valeur=${ligne#*=}
  case "$valeur" in \"*\") valeur=${valeur#\"}; valeur=${valeur%\"} ;; esac
  export "$cle=$valeur"
done < "$CORRECTION_ENV"
SIS_DATABASE_URL=$(printf '%s' "$SIS_DATABASE_URL" | sed "s#@sis-db#@$BASE#")
STALWART_INTERNE=$(printf '%s' "${STALWART_INTERNE:-http://stalwart:8080}" | sed "s#//[^/:]*#//$MAIL#")
export SIS_DATABASE_URL STALWART_INTERNE
PATH="$HOME/.local/bin:$PATH"
SCRIPT=${CORRECTION_SCRIPT:-tache.ts}
case "$SCRIPT" in /*) ;; *) SCRIPT="$ici/$SCRIPT" ;; esac
exec "$HOME/.nvm/nvm-exec" npx tsx "$SCRIPT" "$@"
