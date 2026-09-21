#!/bin/sh
# **L'enveloppe du rappel d'appel** — sous-chantier 0.04.2, lot 1.
#
# Elle ne décide rien : elle rassemble l'environnement et appelle
# `rappeler-l-appel.mjs`, qui porte la règle. Elle existe pour que **le mot de
# passe ne figure jamais dans la crontab**, où un `ps` le montrerait à qui
# passe.
#
#   rappeler-l-appel.sh                  n'envoie rien, dit ce qu'il ferait
#   rappeler-l-appel.sh --pour-de-vrai   envoie
#
# À poser dans la crontab, toutes les cinq minutes :
#
#   */5 * * * * /opt/azcpge/scripts/rappeler-l-appel.sh --pour-de-vrai >> /tmp/rappel-appel.log 2>&1
#
# **Toutes les cinq minutes, mais un rappel par séance** : la marque
# `seances.rappel_appel_le` s'en charge. La fréquence ne règle que la finesse
# du retard, pas le nombre de messages.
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

cd "$RACINE"
exec npx --yes tsx scripts/rappeler-l-appel.mjs "$@"
