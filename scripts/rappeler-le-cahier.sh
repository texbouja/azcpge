#!/bin/sh
# **L'enveloppe du rappel du cahier de textes** — chantier 0.25, lot 5.
#
# Elle ne décide rien : elle rassemble l'environnement et appelle
# `rappeler-le-cahier.mjs`, qui porte la règle. Elle existe pour que **le mot de
# passe ne figure jamais dans la crontab**, où un `ps` le montrerait à qui
# passe.
#
#   rappeler-le-cahier.sh                  n'envoie rien, dit ce qu'il ferait
#   rappeler-le-cahier.sh --pour-de-vrai   envoie
#
# À poser dans la crontab, tous les quarts d'heure :
#
#   */15 * * * * /opt/azcpge/scripts/rappeler-le-cahier.sh --pour-de-vrai >> /tmp/rappel-cahier.log 2>&1
#
# **L'heure ne se décide pas ici** : la crontab tourne à l'horloge de la
# machine, et le rappel part à l'heure du centre (19 h, `RAPPEL_CAHIER_HEURE`)
# — c'est le script qui la lit, avec le fuseau du centre. Avant, il ne fait
# rien. **Un rappel par séance** : la marque `cahier_rappels` s'en charge ; la
# fréquence ne règle que la finesse du retard.
set -eu

RACINE=$(CD=$(dirname "$0"); cd "$CD/.." && pwd)
SECRETS=${AZCPGE_SECRETS:-/opt/secrets}

# Le compte de service. Un rappel automatique n'a personne derrière lui : il
# ne peut pas emprunter la boîte de qui agit, comme le fait l'invitation.
RAPPEL_ADRESSE=${RAPPEL_ADRESSE:-sisadmin@mpstar.ma}
RAPPEL_MOT_DE_PASSE=$(cat "$SECRETS/comptes/sisadmin-mpstar.txt")
export RAPPEL_ADRESSE RAPPEL_MOT_DE_PASSE

# La base n'est pas publiée sur l'hôte : on passe par l'adresse du conteneur,
# comme la migration.
. "$SECRETS/sis-db.env"
SIS_DATABASE_URL=${SIS_DATABASE_URL:-postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@172.26.0.2:5432/$POSTGRES_DB}
export SIS_DATABASE_URL

# Sous cron, le PATH ne connaît pas Node, installé par nvm : sans cette
# ligne, le rappel échouerait en silence (`npx: not found`).
# (`nvm.sh` ne se charge pas sous `set -u` : on prend son Node le plus récent.)
if ! command -v npx >/dev/null 2>&1; then
  for d in "$HOME"/.nvm/versions/node/*/bin; do [ -x "$d/npx" ] && PATH="$d:$PATH"; done
  export PATH
fi

cd "$RACINE"
exec npx --yes tsx scripts/rappeler-le-cahier.mjs "$@"
